class_name Game
extends Node
## Main controller: owns the 3D world, camera, HUD; runs the simulation loop; routes taps to the UI.

const SPEEDS := [0.0, 1.0, 3.0, 9.0]
static var I: Game
var world: LotWorld
var loading: LoadingScreen
var rig: CamRig
var hud: Hud
var mode := "title"          # title | live | buy | build | cas | mini
var _light_t := 0.0
var _autosave_t := 0.0
var slot := 0

func _ready() -> void:
	I = self
	get_tree().root.theme = UIK.make_theme(); UIK.apply_scale(get_tree())
	loading = LoadingScreen.new(); add_child(loading)
	world = LotWorld.new(); add_child(world)
	rig = CamRig.new(); world.add_child(rig); world.cam = rig.cam
	rig.tapped.connect(_on_tap)
	hud = Hud.new(); add_child(hud)
	Life.lot_entered.connect(_on_lot_entered)
	G.notified.connect(func(n): hud.toast(n))
	G.event.connect(_on_event)
	get_tree().set_auto_accept_quit(false)
	get_tree().set_quit_on_go_back(false)
	var args := _cmd_args()
	if args.has("quick"): quick_start(int(args.get("seed", 1)), args.get("fam", "ya,ya"))
	else: hud.show_title()
	if args.has("out"): _auto_shot(args)

## test hook: godot --path . -- quick out=/tmp/x.png wait=3 speed=3 ui=phone|cas|buy|build|mini:cook|title cam=yaw,pitch,dist hour=20
func _await_loaded() -> void:
	await get_tree().process_frame
	while world.building or loading.is_active(): await get_tree().process_frame

func _auto_shot(a: Dictionary) -> void:
	await _await_loaded()
	if a.has("hour") and G.S is Dictionary and G.S.has("t"): G.S.t = G.day_of(G.S.t) * G.DAY + float(a.hour) * 60.0
	if a.has("speed"): G.S.speed = int(a.speed)
	if a.has("job"): G.sim_by_id(G.S.selId).job = {"id": a.job, "lvl": 0, "perf": 0, "tone": "normal"}
	if a.has("cam"):
		var c = a.cam.split_floats(","); rig.yaw = deg_to_rad(c[0]); rig.pitch = deg_to_rad(c[1]); rig.dist = c[2]
	var t := float(a.get("wait", "3"))
	if a.has("dump"):
		for sm in G.S.sims:
			if sm.get("lotId") == G.S.lotId and not sm.get("offlot"):
				var lay := Looks.layers(sm.look, SimView.outfit_for(sm))
				print("SIM ", sm.first, " cat=", sm.outfitCat, " outfit=", lay, " items=", CharAssets.resolve_outfit(sm.look, lay, sm.age).map(func(x): return x.slot))
	if a.has("sim_mins"): Life.simulate(float(a.sim_mins))
	await get_tree().create_timer(t).timeout
	if a.has("dump"):
		for id in world.sim_views:
			var v: SimView = world.sim_views[id]; var sm = G.sim_by_id(id)
			print("DBG view ", sm.first, " pos=", v.position, " sim=", Vector2(sm.x, sm.y), " proxies=", v.avatar.proxies.keys() if v.avatar else "none", " anim=", sm.anim, " clip=", v.cur_clip)
	var ui: String = a.get("ui", "")
	if ui == "loading": loading.begin("Going home…"); loading.step(.42, "Furnishing (21/48)"); await get_tree().create_timer(1.0).timeout
	elif ui == "phone": Phone.open(hud)
	elif ui == "map": Phone.open_map(hud)
	elif ui == "menu": Phone.open_menu(hud)
	elif ui == "cas":
		var cs = G.sim_by_id(G.S.selId)
		if a.has("hairc"): cs.look.hair.c1 = "#" + a.hairc.trim_prefix("#")
		if a.has("hairs"): cs.look.hair.style = a.hairs
		print("DBG hair ", cs.look.hair)
		set_mode("cas"); await hud.open_cas({"mode": "edit", "simId": G.S.selId})
		hud.cas.zoom = a.get("zoom", "body"); hud.cas.tab = a.get("tab", "body"); hud.cas._render_right()
	elif ui == "casnew": set_mode("cas"); await hud.open_cas({"mode": "new"})
	elif ui == "buy" or ui == "build": set_mode(ui)
	elif ui.begins_with("mini:"): hud.start_minigame([ui.substr(5), G.S.selId])
	elif ui == "pie":
		var s = G.sim_by_id(G.S.selId); hud.self_menu(get_viewport().get_visible_rect().size / 2, s)
	elif ui == "objpie":
		var s = G.sim_by_id(G.S.selId); var lot = G.curLot()
		for o in lot.objects: if o.type == a.get("obj", "fridge"): hud.obj_menu(get_viewport().get_visible_rect().size / 2, s, o); break
	# bb="room:14,11,18,14;door:14,13.5;place:bed_single@16,12,0;move:tv@6,10,2;sell:chair_arm;wall:..;floor:x0,y0,x1,y1;hammer:type"
	if a.has("look"): var lk = a.look.split_floats(","); rig.focus(Vector3(lk[0], 0, lk[1]), lk[2] if lk.size() > 2 else -1.0); rig._smooth_t = rig.target
	# press="New Game|Done|OK|Starter": tap visible buttons whose text contains each label, in order (end-to-end flows)
	if a.has("press"):
		for lbl in a.press.split("|"):
			var b := _find_button(hud, lbl)
			var pw := float(a.get("pwait", "0"))  # keep looking up to pwait seconds (buttons that appear later)
			while b == null and pw > 0:
				await get_tree().create_timer(.5).timeout; pw -= .5; b = _find_button(hud, lbl)
			if lbl == a.press.split("|")[-1] and a.has("dbgsim"): var ds = G.sim_by_id(G.S.selId); print("DBG cur=", ds.get("cur", {}).get("n") if ds.get("cur") else null, " mini=", ds.get("miniGame"), " anim=", ds.get("anim"))
			print("PRESS ", lbl, " -> ", (b.text.replace("\n", " ") if b else "NOT FOUND"))
			if b: b.pressed.emit()
			await get_tree().create_timer(float(a.get("step", "2.5"))).timeout
	if a.has("bb"): await _bb_script(a.bb)
	if a.has("sel"): G.S.selId = G.hh_by_id(G.S.activeHH).members[int(a.sel)]
	if a.has("focus"):
		var s = G.sim_by_id(G.S.selId); rig.focus(Vector3(s.x, 0, s.y), float(a.focus)); rig._smooth_t = rig.target
	await get_tree().create_timer(float(a.get("wait2", "1.5"))).timeout
	if ui != "loading": await _await_loaded()
	await RenderingServer.frame_post_draw
	get_viewport().get_texture().get_image().save_png(a.out); print("SAVED ", a.out)
	if a.has("stats"): print("DBG drawcalls=", RenderingServer.get_rendering_info(RenderingServer.RENDERING_INFO_TOTAL_DRAW_CALLS_IN_FRAME), " objects=", RenderingServer.get_rendering_info(RenderingServer.RENDERING_INFO_TOTAL_OBJECTS_IN_FRAME), " prims=", RenderingServer.get_rendering_info(RenderingServer.RENDERING_INFO_TOTAL_PRIMITIVES_IN_FRAME), " nodes=", get_tree().get_node_count())
	if a.has("tris"): _tri_report()
	get_tree().quit()

## test hook: triangles per top-level world child (sims, objects, walls), largest first
func _tri_report() -> void:
	var tot := {}
	var cast := {}
	for mi in world.find_children("*", "MeshInstance3D", true, false):
		if not mi.is_visible_in_tree() or mi.mesh == null: continue
		var n := 0
		for si in mi.mesh.get_surface_count():
			var arr = mi.mesh.surface_get_arrays(si)
			var idx = arr[Mesh.ARRAY_INDEX]
			n += (idx.size() if idx != null else arr[Mesh.ARRAY_VERTEX].size()) / 3
		var p: Node = mi
		while p.get_parent() != world.lot_root and p.get_parent() != world.struct_root and p.get_parent() != world and p.get_parent() != null: p = p.get_parent()
		var key := String(p.name)
		if key.begins_with("@"): key = (p.get_script().get_global_name() if p.get_script() else p.get_class()) + ":" + String(mi.mesh.resource_path.get_file() if mi.mesh.resource_path else mi.name)
		key = key.left(40)
		tot[key] = tot.get(key, 0) + n
		if mi.cast_shadow != GeometryInstance3D.SHADOW_CASTING_SETTING_OFF: cast[key] = cast.get(key, 0) + n
	var keys := tot.keys(); keys.sort_custom(func(x, y): return tot[x] > tot[y])
	for k in keys.slice(0, 25): print("TRIS ", k, " ", tot[k], " shadow=", cast.get(k, 0))

func _find_button(n: Node, lbl: String) -> Button:
	# last match wins: the newest modal is added last, so its buttons take priority
	var found: Button = null
	for c in n.get_children():
		if c is Button and c.is_visible_in_tree() and lbl.to_lower() in c.text.to_lower(): found = c
		var sub := _find_button(c, lbl)
		if sub: found = sub
	return found

func _cmd_args() -> Dictionary:
	var a := {}
	for s in OS.get_cmdline_user_args():
		var kv := s.split("=", true, 1); a[kv[0]] = kv[1] if kv.size() > 1 else "1"
	return a

# ---------- game flow ----------
func new_game_with(sims: Array, hh_name: String, lot: Dictionary) -> void:
	var h := Life.create_player_household(sims, hh_name)
	Life.move_household_to(h, lot)
	G.S.selId = sims[0].id
	for s in sims: s.lotId = lot.id
	Life.enter_lot(lot, sims.map(func(s): return s.id))
	G.S.speed = 1
	G.notify("Welcome home, %s family! Tap objects to interact, tap your Sim for options." % hh_name, "🏡")

## fam: comma-separated ages (ya, adult, teen, child, baby, elder; prefix m: for a male), e.g. fam=ya,m:adult,child,baby
func quick_start(seed_v := 1, fam := "ya,ya") -> void:
	seed(seed_v)
	var homes := Life.new_world()
	var sims := []
	for spec in fam.split(","):
		var g := "m" if spec.begins_with("m:") else "f"; var age := spec.trim_prefix("m:")
		var o := {"gender": g, "age": age}
		if sims.size(): o.last = sims[0].last
		sims.append(Sim.make_sim(o))
	for i in sims.size():
		for j in range(i + 1, sims.size()): G.rel(sims[i].id, sims[j].id).merge({"met": true, "f": 70}, true)
	var adults := sims.filter(func(x): return Sim.is_adultish(x))
	for k in sims: if not Sim.is_adultish(k): k.parents = adults.slice(0, 2).map(func(x): return x.id)
	new_game_with(sims, sims[0].last, homes[0])

func load_slot(i: int) -> bool:
	if not G.load_game(i): G.notify("Could not load that save.", "⚠️"); return false
	slot = i
	var lot = G.curLot()
	var h = G.hh_by_id(G.S.activeHH)
	var sel = G.sim_by_id(G.S.selId)
	if sel == null or sel.get("dead"): G.S.selId = h.members[0]
	_on_lot_entered(lot)
	G.S.speed = 1
	G.notify("Welcome back to the %s household!" % h.name, "🏡")
	return true

var _load_token := 0

func _on_lot_entered(lot) -> void:
	_load_token += 1; var tok := _load_token
	loading.begin("Visiting %s…" % lot.get("name", "the lot") if lot.get("ownerHH") != G.S.activeHH else "Going home…")
	world.set_quality(int(G.S.settings.get("quality", 1)))
	await world.build_lot_async(lot, func(p, txt): loading.step(p, txt))
	if tok != _load_token: return   # another lot started loading meanwhile
	loading.end()
	rig.bounds = Rect2(-4, -4, lot.w + 8, lot.h + 8)
	var s = G.sim_by_id(G.S.selId)
	if s and s.get("lotId") == lot.id: rig.target = Vector3(s.x, 0, s.y); rig._smooth_t = rig.target
	else: rig.target = Vector3(lot.w / 2.0, 0, lot.h / 2.0)
	rig.dist = 13.0
	set_mode("live")
	hud.on_lot_entered(lot)

func set_mode(m: String) -> void:
	var prev := mode
	if m in ["buy", "build"]:
		var lot = G.curLot()
		if lot == null or lot.get("ownerHH") != G.S.activeHH: G.notify("You can only build on your own lot.", "🚫"); m = "live"
	if m in ["buy", "build", "cas"] and not (prev in ["buy", "build", "cas"]): G.S._prevSpeed = G.S.get("speed", 1); G.S.speed = 0
	elif m == "live" and prev in ["buy", "build", "cas"]: G.S.speed = G.S.get("_prevSpeed", 1)
	mode = m
	rig.capture_drag = m in ["buy", "build"]
	world.cut_mode = 1 if m == "live" else world.cut_mode
	hud.on_mode(m, prev)

# ---------- loop ----------
func _process(dt: float) -> void:
	dt = minf(dt, .1)
	if not (G.S is Dictionary) or G.S.get("lotId") == null: return
	if world.building: return   # loading screen up: no sim ticks until the lot is built
	var mult: float = SPEEDS[clampi(int(G.S.get("speed", 1)), 0, 3)]
	if int(G.S.get("speed", 1)) == 3:
		var act: Array = G.hhMembers({"hh": G.S.activeHH}).filter(func(s): return s.get("lotId") == G.S.lotId and not s.get("offlot") and s.age != "baby")
		if act.size() and act.all(func(s): return s.get("atWork") or (s.get("cur") and s.cur.get("sleeping"))): mult = 40.0
	if mode != "live" or hud.blocking(): mult = 0.0
	G.S._animSpeed = clampf(mult, 1.0, 3.0) if mult > 0 else 1.0
	if mult > 0: Life.simulate(dt * mult)
	world.set_time(G.S.t)
	world.sync(dt)
	hud.tick(dt)
	_autosave_t += dt
	if _autosave_t > 300 and G.S.settings.get("autosave", true): _autosave_t = 0; G.save_game(slot, true)

func _notification(what: int) -> void:
	if what == NOTIFICATION_APPLICATION_PAUSED or what == NOTIFICATION_APPLICATION_FOCUS_OUT:
		if G.S is Dictionary and G.S.get("lotId") != null and G.S.settings.get("autosave", true): G.save_game(slot, true)
	elif what == NOTIFICATION_WM_GO_BACK_REQUEST or what == NOTIFICATION_WM_CLOSE_REQUEST:
		if not hud.back():
			if G.S is Dictionary and G.S.get("lotId") != null: G.save_game(slot, true)
			get_tree().quit()

# ---------- picking ----------
func pick(sp: Vector2) -> Dictionary:
	var from := rig.cam.project_ray_origin(sp); var dir := rig.cam.project_ray_normal(sp)
	var space := world.get_world_3d().direct_space_state
	var q := PhysicsRayQueryParameters3D.create(from, from + dir * 200.0)
	var ex := []
	for i in 6:
		var r := space.intersect_ray(q)
		if r.is_empty(): break
		var c: Object = r.collider
		if c.has_meta("sim"): return {"kind": "sim", "s": G.sim_by_id(c.get_meta("sim")), "pos": r.position}
		if c.has_meta("pet"): return {"kind": "pet", "p": G.pet_by_id(c.get_meta("pet")), "pos": r.position}
		if c.has_meta("obj"):
			var o = c.get_meta("obj")
			# hidden (cut-away) walls shouldn't block: objects always pickable
			return {"kind": "obj", "o": o, "pos": r.position}
		if c.has_meta("ground"):
			var lp := world.lot_root.to_local(r.position); return {"kind": "ground", "x": lp.x, "y": lp.z, "pos": r.position}
		ex.append(r.rid); q.exclude = ex
	var gp = rig.ground_point(sp)
	if gp != null: var lp: Vector3 = world.lot_root.to_local(gp); return {"kind": "ground", "x": lp.x, "y": lp.z, "pos": gp}
	return {}

func _on_tap(sp: Vector2) -> void:
	if hud.pie_open(): hud.close_pie(); return
	if mode == "live": hud.tap_live(sp, pick(sp))
	elif mode == "buy": hud.tap_buy(sp, pick(sp))
	elif mode == "build": hud.tap_build(sp, pick(sp))

func _on_event(name: String, args: Array) -> void:
	if name == "ui": hud.on_ui_request(args)
	elif name == "mini": hud.start_minigame(args)

## test hook: run buy/build operations through the same code paths the touch UI uses
func _bb_script(src: String) -> void:
	var bb: BuyBuild = hud.buybuild; var lot = G.curLot(); var h = G.hh_by_id(G.S.activeHH)
	var first_of = func(t: String): for o in lot.objects: if o.type == t: return o
	for op in src.split(";"):
		var kv := op.split(":"); var cmd := kv[0]; var arg := kv[1] if kv.size() > 1 else ""
		var f0: float = h.funds; var res := ""
		match cmd:
			"place", "move":
				var p := arg.split("@"); var n = p[1].split_floats(",")
				if cmd == "place": bb.start_place(p[0])
				else:
					var o = first_of.call(p[0])
					if o == null: res = "no " + p[0]
					else: bb.start_place(p[0], o)
				if bb.placing:
					bb.placing.o.x = int(n[0]); bb.placing.o.y = int(n[1]); if n.size() > 2: bb.placing.o.rot = int(n[2])
					bb._update_ghost(); res = "err=%s" % bb.placing.err; bb.commit_place(); if bb.placing: bb.cancel_place()
			"sell":
				var o = first_of.call(arg)
				if o: bb.start_place(arg, o); bb._sell(); res = "sold"
			"room", "wall", "delwall", "floor", "delfloor":
				var n = arg.split_floats(","); bb.tool = cmd
				if cmd in ["room", "floor", "delfloor"]: bb._build_drag(Vector3(n[0] + .5, 0, n[1] + .5), Vector3(n[2] + .5, 0, n[3] + .5), true)
				else: bb._build_drag(Vector3(n[0], 0, n[1]), Vector3(n[2], 0, n[3]), true)
			"door", "window", "wallpaper":
				var n = arg.split_floats(","); bb.tool = cmd; bb.edge_tool(Vector3(n[0], 0, n[1]))
			"hammer":
				var o = first_of.call(arg)
				if o: bb.tool = "hammer"; bb.tap(Vector2.ZERO, {"kind": "obj", "o": o}); res = "removed"
			"reach":
				var e = Lots.entry_point(lot); var bad := []
				for o in lot.objects:
					for si in Lots.obj_slots(o).size():
						var info: Dictionary = Lots.slot_info(lot, o, si)
						if info.tiles.is_empty() or Lots.find_path(lot, e[0] + .5, e[1] + .5, info.tiles) == null: bad.append("%s@%d,%d" % [o.type, o.x, o.y])
				res = "unreachable=%s" % [bad]
		print("BB %s -> %s funds %d -> %d objs=%d" % [op, res, f0, h.funds, lot.objects.size()])
		await get_tree().process_frame
