class_name LotWorld
extends Node3D
## 3D presentation of the current lot: environment/time of day, ground, floors, walls (cutaway), objects, sims, pets.

const WALL_H := 2.7
const WALL_T := 0.12
var env: Environment
var sky_mat: PanoramaSkyMaterial
var sun: DirectionalLight3D
var moon_fill: DirectionalLight3D
var lot: Dictionary = {}
var lot_root: Node3D
var building := false   # build_lot_async in progress
var struct_root: Node3D
var ghost: Node3D
var preview_root: Node3D
var obj_nodes := {}          # obj id -> Node3D
var sim_views := {}          # sim id -> SimView
var pet_views := {}
var wall_segs := []          # [{node, short, mid:Vector2, normal:Vector2, far_tile:Vector2i, near_tile}]
var cut_mode := 1            # 0 walls up, 1 cutaway, 2 walls down
var cam: Camera3D
var _sky_name := ""
var lights_pool: Array[OmniLight3D] = []
var _mat_cache := {}
var _model_cache := {}
var _hdr := {}

func _ready() -> void:
	env = Environment.new()
	var sky := Sky.new(); sky_mat = PanoramaSkyMaterial.new(); sky.sky_material = sky_mat; env.sky = sky
	env.background_mode = Environment.BG_SKY; env.ambient_light_source = Environment.AMBIENT_SOURCE_SKY; env.reflected_light_source = Environment.REFLECTION_SOURCE_SKY
	env.tonemap_mode = Environment.TONE_MAPPER_AGX; env.tonemap_exposure = 1.0
	env.ssao_enabled = true; env.ssao_radius = 1.2; env.ssao_intensity = 1.6
	env.ssil_enabled = true; env.ssil_intensity = .8
	env.glow_enabled = true; env.glow_intensity = .25; env.glow_bloom = .05
	env.fog_enabled = true; env.fog_density = .0025; env.fog_aerial_perspective = .4
	env.sdfgi_enabled = false
	env.adjustment_enabled = true; env.adjustment_saturation = 1.08; env.adjustment_contrast = 1.04
	var we := WorldEnvironment.new(); we.environment = env; add_child(we)
	sun = DirectionalLight3D.new(); sun.shadow_enabled = true; sun.directional_shadow_mode = DirectionalLight3D.SHADOW_PARALLEL_2_SPLITS
	sun.directional_shadow_max_distance = 45.0; sun.shadow_blur = 1.5; sun.light_angular_distance = .6; add_child(sun)
	for i in 6:
		var l := OmniLight3D.new(); l.omni_range = 6.0; l.light_energy = 0.0; l.shadow_enabled = i < 2; l.light_color = Color(1, .82, .62); add_child(l); lights_pool.append(l)
	lot_root = Node3D.new(); add_child(lot_root)
	G.event.connect(_on_event)

# ---------------- time of day ----------------
var _time_t := -1e9
func set_time(t: float, force := false) -> void:
	# called every frame: only redo sun/sky/lamps when a game minute has passed
	if not force and absf(t - _time_t) < 1.0: return
	_time_t = t
	var h := G.hour_of(t)
	var day := clampf(sin((h - 6.0) / 12.0 * PI), -1, 1)     # 1 at noon, 0 at 6/18, <0 at night
	var sky_name := "kloofendal_48d_partly_cloudy_puresky"
	if (h >= 17.0 and h < 20.0) or (h >= 5.0 and h < 7.0): sky_name = "belfast_sunset_puresky"
	elif h >= 20.0 or h < 5.0: sky_name = "qwantani_night_puresky"
	if sky_name != _sky_name:
		_sky_name = sky_name
		if not _hdr.has(sky_name): _hdr[sky_name] = load("res://assets/hdr/%s.hdr" % sky_name)
		sky_mat.panorama = _hdr[sky_name]
	var elev := maxf(day, 0.0) * 62.0 + 6.0
	var az := (h - 12.0) / 12.0 * 160.0
	sun.rotation_degrees = Vector3(-elev, az + 30.0, 0)
	var warm := 1.0 - clampf(day * 2.0, 0, 1)
	sun.light_color = Color(1, .96, .9).lerp(Color(1, .62, .38), warm)
	sun.light_energy = clampf(day * 2.6, 0.0, 2.2) if day > 0 else .12
	if day <= 0: sun.light_color = Color(.55, .65, 1.0); sun.rotation_degrees = Vector3(-35, 200, 0)
	env.background_energy_multiplier = lerpf(.25, 1.0, clampf(day + .25, 0, 1))
	env.ambient_light_energy = lerpf(.35, 1.0, clampf(day + .2, 0, 1))
	env.tonemap_exposure = lerpf(1.6, 1.0, clampf(day + .2, 0, 1))
	_update_lamps(day < .15)

func _update_lamps(night: bool) -> void:
	var lamps := []
	if night and not lot.is_empty():
		for o in lot.objects:
			var d := Lots.obj_def(o)
			if d.get("light") and o.get("state", {}).get("on", true) != false: lamps.append(o)
	var focus := cam.global_position if cam else Vector3.ZERO
	lamps.sort_custom(func(a, b): return Vector3(a.x, 0, a.y).distance_to(focus) < Vector3(b.x, 0, b.y).distance_to(focus))
	for i in lights_pool.size():
		var l := lights_pool[i]
		if i < lamps.size():
			var o = lamps[i]; var c := Lots.obj_center(o); var d := Lots.obj_def(o)
			l.global_position = lot_root.to_global(Vector3(c.x, float(d.get("lightY", 1.6)), c.y)); l.light_energy = float(d.light) * 1.4; l.visible = true
		else: l.visible = false; l.light_energy = 0

# ---------------- lot ----------------
## Same as build_lot, spread over frames with progress reports so the loading bar keeps moving:
## ground/walls, then objects in ~25 ms batches, then one SimView (avatar build + clothes fitting) per step.
## progress.call(fraction, status_text) is called before each await.
func build_lot_async(p_lot: Dictionary, progress: Callable) -> void:
	building = true
	progress.call(.05, "Laying out the lot")
	await get_tree().process_frame
	_clear_lot(p_lot)
	_build_ground()
	struct_root = Node3D.new(); lot_root.add_child(struct_root)
	_build_floors(); _build_walls()
	progress.call(.15, "Building walls and floors")
	await get_tree().process_frame
	var objs: Array = lot.objects; var t0 := Time.get_ticks_msec()
	for i in objs.size():
		add_obj(objs[i])
		if Time.get_ticks_msec() - t0 > 25:
			progress.call(.15 + .45 * float(i + 1) / objs.size(), "Furnishing (%d/%d)" % [i + 1, objs.size()])
			await get_tree().process_frame; t0 = Time.get_ticks_msec()
	set_time(G.S.t, true)
	var here: Array = G.S.sims.filter(func(s): return not s.get("dead") and not s.get("offlot") and s.get("lotId") == lot.get("id") and not s.get("atWork"))
	for i in here.size():
		var s = here[i]
		progress.call(.6 + .38 * float(i) / maxf(here.size(), 1), "Getting %s ready" % s.get("first", "everyone"))
		await get_tree().process_frame
		if not sim_views.has(s.id): var v := SimView.new(); lot_root.add_child(v); v.setup(s); sim_views[s.id] = v
	progress.call(1.0, "Ready!")
	building = false

func _clear_lot(p_lot: Dictionary) -> void:
	lot = p_lot
	for c in lot_root.get_children(): c.queue_free()
	obj_nodes.clear(); wall_segs.clear()
	for k in sim_views: sim_views[k].queue_free()
	sim_views.clear()
	for k in pet_views: pet_views[k].queue_free()
	pet_views.clear()
	ghost = null; preview_root = null

func build_lot(p_lot: Dictionary) -> void:
	lot = p_lot
	for c in lot_root.get_children(): c.queue_free()
	obj_nodes.clear(); wall_segs.clear()
	for k in sim_views: sim_views[k].queue_free()
	sim_views.clear()
	for k in pet_views: pet_views[k].queue_free()
	pet_views.clear()
	ghost = null; preview_root = null
	_build_ground()
	struct_root = Node3D.new(); lot_root.add_child(struct_root)
	_build_floors(); _build_walls()
	for o in lot.objects: add_obj(o)
	set_time(G.S.t, true)

func tex_mat(name: String, tint = null, rough := .8, scale := 1.0, metal := 0.0) -> StandardMaterial3D:
	var key := "%s|%s|%s|%s" % [name, tint, rough, scale]
	if _mat_cache.has(key): return _mat_cache[key]
	var m := StandardMaterial3D.new()
	var dp := "res://assets/tex/%s_diff.jpg" % name
	if ResourceLoader.exists(dp):
		m.albedo_texture = load(dp)
		var np := "res://assets/tex/%s_nor.jpg" % name
		if ResourceLoader.exists(np): m.normal_enabled = true; m.normal_texture = load(np); m.normal_scale = .8
		var ap := "res://assets/tex/%s_arm.jpg" % name
		if ResourceLoader.exists(ap):
			m.ao_enabled = true; m.ao_texture = load(ap); m.ao_texture_channel = BaseMaterial3D.TEXTURE_CHANNEL_RED
			m.roughness_texture = load(ap); m.roughness_texture_channel = BaseMaterial3D.TEXTURE_CHANNEL_GREEN; m.roughness = 1.0
		else: m.roughness = rough
	else: m.roughness = rough
	if tint != null: m.albedo_color = Color(tint)
	m.metallic = metal
	m.uv1_triplanar = true; m.uv1_world_triplanar = true; m.uv1_scale = Vector3.ONE * scale
	m.texture_filter = BaseMaterial3D.TEXTURE_FILTER_LINEAR_WITH_MIPMAPS_ANISOTROPIC
	_mat_cache[key] = m; return m

func floor_mat(id: int) -> Material:
	var ft = D.FLOOR_TEX.get(str(id))
	if ft == null:
		var fd = D.FLOORS[id] if id < D.FLOORS.size() else D.FLOORS[1]
		var m := StandardMaterial3D.new(); m.albedo_color = Color(fd.c); m.roughness = .8; return m
	return tex_mat(ft[0], ft[1], .25 if id in [7, 21, 16] else .7, .5)

func wall_mat(style: int) -> Material:
	var wt = D.WALL_TEX.get(str(style))
	if wt == null:
		var wd = D.WALLS[style] if style < D.WALLS.size() and D.WALLS[style] else D.WALLS[1]
		var m := StandardMaterial3D.new(); m.albedo_color = Color(wd.c); m.roughness = .85; return m
	return tex_mat(wt[0], wt[1], .85, .45)

func _build_ground() -> void:
	var W: int = lot.w; var H: int = lot.h
	var g := MeshInstance3D.new(); var pm := PlaneMesh.new(); pm.size = Vector2(160, 160); g.mesh = pm
	g.position = Vector3(W / 2.0, -.01, H / 2.0); g.material_override = _ground_mat(); g.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF; lot_root.add_child(g)
	var road := MeshInstance3D.new(); var rm := PlaneMesh.new(); rm.size = Vector2(160, 8); road.mesh = rm
	road.position = Vector3(W / 2.0, .005, H + 5.5); road.material_override = tex_mat("asphalt_02", null, .9, .25); lot_root.add_child(road)
	var walk := MeshInstance3D.new(); var wm := BoxMesh.new(); wm.size = Vector3(160, .12, 1.6); walk.mesh = wm
	walk.position = Vector3(W / 2.0, .04, H + .8); walk.material_override = tex_mat("concrete_pavement", null, .9, .5); lot_root.add_child(walk)
	# lot collision for taps
	var body := StaticBody3D.new(); var cs := CollisionShape3D.new(); var bs := BoxShape3D.new(); bs.size = Vector3(W, .02, H); cs.shape = bs; body.position = Vector3(W / 2.0, 0, H / 2.0); body.add_child(cs); body.set_meta("ground", true); lot_root.add_child(body)
	# neighbour houses (simple massing) for context
	for side in [-1, 1]:
		var hn := _facade(Vector3(W / 2.0 + side * (W + 4), 0, H / 2.0 - 1), 12, 9)
		lot_root.add_child(hn)

func _ground_mat() -> Material:
	if _mat_cache.has("_ground"): return _mat_cache["_ground"]
	var m := ShaderMaterial.new(); m.shader = load("res://shaders/ground.gdshader")
	m.set_shader_parameter("grass_tex", load("res://assets/tex/leafy_grass_diff.jpg"))
	m.set_shader_parameter("grass_nor", load("res://assets/tex/leafy_grass_nor.jpg"))
	m.set_shader_parameter("grass_arm", load("res://assets/tex/leafy_grass_arm.jpg"))
	_mat_cache["_ground"] = m; return m

func _facade(pos: Vector3, w: float, d: float) -> Node3D:
	var n := Node3D.new(); n.position = pos
	var body := MeshInstance3D.new(); var bm := BoxMesh.new(); bm.size = Vector3(w, 5.4, d); body.mesh = bm; body.position.y = 2.7
	body.material_override = tex_mat(G.choice(["exterior_wall_cladding", "brick_wall_001", "castle_brick_02_white", "white_planks_clean"]), null, .85, .4); n.add_child(body)
	var roof := MeshInstance3D.new(); var pr := PrismMesh.new(); pr.size = Vector3(w + .8, 2.2, d + .8); roof.mesh = pr; roof.position.y = 6.5; roof.rotation_degrees.y = 90
	var rmat := StandardMaterial3D.new(); rmat.albedo_color = Color(.32, .26, .24); rmat.roughness = .9; roof.material_override = rmat; n.add_child(roof)
	return n

func _build_floors() -> void:
	var by := {}
	for y in lot.h:
		for x in lot.w:
			var f: int = lot.floors[y * lot.w + x]
			if f == Lots.NONE: continue
			if not by.has(f): by[f] = []
			by[f].append(Vector2i(x, y))
	for f in by:
		var st := SurfaceTool.new(); st.begin(Mesh.PRIMITIVE_TRIANGLES)
		var hgt := .03 if not (f in [0, 9, 15, 22, 23, 24]) else .015
		for t in by[f]:
			var x0: float = t.x; var z0: float = t.y
			st.set_normal(Vector3.UP)
			for v in [Vector3(x0, hgt, z0), Vector3(x0 + 1, hgt, z0), Vector3(x0 + 1, hgt, z0 + 1), Vector3(x0, hgt, z0), Vector3(x0 + 1, hgt, z0 + 1), Vector3(x0, hgt, z0 + 1)]:
				st.set_uv(Vector2(v.x, v.z) * .5); st.add_vertex(v)
		st.generate_tangents()
		var mi := MeshInstance3D.new(); mi.mesh = st.commit(); mi.material_override = floor_mat(f); mi.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF; lot_root.add_child(mi)

# ---------------- walls ----------------
func _build_walls() -> void:
	var W: int = lot.w; var H: int = lot.h
	for y in H + 1:
		for x in W:
			var v: int = lot.hW[y * W + x]
			if Lots.w_style(v): _wall_seg(Vector3(x, 0, y), Vector3(x + 1, 0, y), v, Vector2(0, 1), Vector2i(x, y - 1), Vector2i(x, y))
	for y in H:
		for x in W + 1:
			var v: int = lot.vW[y * (W + 1) + x]
			if Lots.w_style(v): _wall_seg(Vector3(x, 0, y), Vector3(x, 0, y + 1), v, Vector2(1, 0), Vector2i(x - 1, y), Vector2i(x, y))
	_merge_walls()

func _box(parent: Node3D, size: Vector3, pos: Vector3, mat: Material, shadow := true) -> MeshInstance3D:
	var mi := MeshInstance3D.new(); var bm := BoxMesh.new(); bm.size = size; mi.mesh = bm; mi.position = pos; mi.material_override = mat
	mi.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_ON if shadow else GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	parent.add_child(mi); return mi

func _wall_seg(a: Vector3, b: Vector3, v: int, normal: Vector2, tile_a: Vector2i, tile_b: Vector2i) -> void:
	# Records the boxes of one wall segment (full height + low cutaway version); _merge_walls() turns them into
	# one mesh per wall line and material, so a house is a handful of draw calls instead of hundreds.
	var style := Lots.w_style(v); var open := Lots.w_open(v); var mat := wall_mat(style)
	var mid := (a + b) / 2.0; var horiz := normal.y != 0
	var base := Transform3D(Basis(Vector3.UP, 0.0 if horiz else PI / 2), mid)
	var full := []; var short := []
	var add := func(list: Array, size: Vector3, pos: Vector3, m: Material, shadow := true): list.append([base * Transform3D(Basis(), pos), size, m, shadow])
	var L := 1.0 + WALL_T
	var trim := _trim_mat()
	if open == 1:  # door
		add.call(full, Vector3(L, WALL_H - 2.1, WALL_T), Vector3(0, 2.1 + (WALL_H - 2.1) / 2, 0), mat)
		add.call(full, Vector3(.12, 2.1, WALL_T), Vector3(-.5 + .06, 1.05, 0), mat); add.call(full, Vector3(.12, 2.1, WALL_T), Vector3(.5 - .06, 1.05, 0), mat)
		for sd in [-1, 1]: add.call(full, Vector3(.05, 2.12, WALL_T + .04), Vector3(sd * .42, 1.06, 0), trim)
		add.call(full, Vector3(.9, .06, WALL_T + .04), Vector3(0, 2.1, 0), trim)
		add.call(full, Vector3(.8, 2.04, .045), Vector3(0, 1.03, 0), _door_mat())
		add.call(full, Vector3(.05, .05, .09), Vector3(.32, .98, 0), _metal_mat())
		add.call(short, Vector3(.12, .35, WALL_T), Vector3(-.44, .175, 0), mat); add.call(short, Vector3(.12, .35, WALL_T), Vector3(.44, .175, 0), mat)
	elif open == 2:  # window
		add.call(full, Vector3(L, .9, WALL_T), Vector3(0, .45, 0), mat)
		add.call(full, Vector3(L, WALL_H - 2.1, WALL_T), Vector3(0, 2.1 + (WALL_H - 2.1) / 2, 0), mat)
		add.call(full, Vector3(.14, 1.2, WALL_T), Vector3(-.5 + .07, 1.5, 0), mat); add.call(full, Vector3(.14, 1.2, WALL_T), Vector3(.5 - .07, 1.5, 0), mat)
		add.call(full, Vector3(.76, .05, WALL_T + .08), Vector3(0, .9, 0), trim); add.call(full, Vector3(.76, .05, WALL_T + .02), Vector3(0, 2.1, 0), trim)
		add.call(full, Vector3(.04, 1.2, WALL_T + .02), Vector3(0, 1.5, 0), trim)
		add.call(full, Vector3(.72, 1.16, .012), Vector3(0, 1.5, 0), _glass_mat(), false)
		add.call(short, Vector3(L, .35, WALL_T), Vector3(0, .175, 0), mat)
	else:
		add.call(full, Vector3(L, WALL_H, WALL_T), Vector3(0, WALL_H / 2, 0), mat)
		add.call(full, Vector3(L, .1, WALL_T + .03), Vector3(0, .05, 0), trim, false)
		add.call(short, Vector3(L, .35, WALL_T), Vector3(0, .175, 0), mat)
	var line := ("h%d" % int(round(a.z))) if horiz else ("v%d" % int(round(a.x)))
	wall_segs.append({"full": full, "short": short, "mid": Vector2(mid.x, mid.z), "normal": normal, "ta": tile_a, "tb": tile_b, "line": line})

var wall_lines := []          # [{mid, normal, states: {up|down|pos|neg: [MeshInstance3D]}}]
var _box_meshes := {}

func _merge_walls() -> void:
	# Per wall line, build four versions: all up, all cut down, and cut as seen from either side.
	wall_lines.clear()
	var by := {}
	for w in wall_segs:
		if not by.has(w.line): by[w.line] = []
		by[w.line].append(w)
	for k in by:
		var segs: Array = by[k]
		var ln := {"mid": segs[0].mid, "normal": segs[0].normal, "states": {}}
		for st in ["up", "down", "pos", "neg"]:
			var parts := []
			for w in segs:
				var cut: bool = st == "down"
				if st == "pos": cut = Lots.is_indoor(lot, w.ta.x, w.ta.y)
				elif st == "neg": cut = Lots.is_indoor(lot, w.tb.x, w.tb.y)
				parts.append_array(w.short if cut else w.full)
			ln.states[st] = _merged_nodes(parts)
		wall_lines.append(ln)

func _merged_nodes(parts: Array) -> Array:
	# one MeshInstance per shadow setting, one surface per material
	var groups := {}
	for p in parts:
		var key: bool = p[3]
		if not groups.has(key): groups[key] = {}
		if not groups[key].has(p[2]): groups[key][p[2]] = SurfaceTool.new()
		var stl: SurfaceTool = groups[key][p[2]]
		var sk := str(p[1])
		if not _box_meshes.has(sk): var bm := BoxMesh.new(); bm.size = p[1]; _box_meshes[sk] = bm
		stl.append_from(_box_meshes[sk], 0, p[0])
	var out := []
	for shadow in groups:
		var am := ArrayMesh.new()
		for m in groups[shadow]:
			var stl: SurfaceTool = groups[shadow][m]
			am = stl.commit(am); am.surface_set_material(am.get_surface_count() - 1, m)
		var mi := MeshInstance3D.new(); mi.mesh = am; mi.visible = false
		mi.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_ON if shadow else GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
		struct_root.add_child(mi); out.append(mi)
	return out

func _trim_mat() -> Material:
	if not _mat_cache.has("trim"): var m := StandardMaterial3D.new(); m.albedo_color = Color(.95, .94, .92); m.roughness = .4; _mat_cache.trim = m
	return _mat_cache.trim
func _door_mat() -> Material:
	if not _mat_cache.has("door"): _mat_cache.door = tex_mat("wooden_panels", "#c8b8a0", .6, .8)
	return _mat_cache.door
func _metal_mat() -> Material:
	if not _mat_cache.has("metal"): var m := StandardMaterial3D.new(); m.albedo_color = Color(.8, .78, .72); m.metallic = 1.0; m.roughness = .25; _mat_cache.metal = m
	return _mat_cache.metal
func _glass_mat() -> Material:
	if not _mat_cache.has("glass"):
		var m := StandardMaterial3D.new(); m.albedo_color = Color(.75, .85, .9, .18); m.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA; m.roughness = .02; m.metallic_specular = 1.0
		m.cull_mode = BaseMaterial3D.CULL_DISABLED; _mat_cache.glass = m
	return _mat_cache.glass

func update_cutaway() -> void:
	if cam == null: return
	var cp := lot_root.to_local(cam.global_position); var c2 := Vector2(cp.x, cp.z)
	for ln in wall_lines:
		var st := "up"
		if cut_mode == 2: st = "down"
		elif cut_mode == 1:
			# segments on one line share the camera side; cut the walls whose far side is indoors
			var side: float = (c2 - ln.mid).dot(ln.normal)
			if absf(side) > .2: st = "pos" if side > 0 else "neg"
		for k in ln.states:
			for mi in ln.states[k]: mi.visible = k == st

func rebuild_structure() -> void:
	for c in struct_root.get_children(): c.queue_free()
	wall_segs.clear(); _build_floors(); _build_walls(); update_cutaway()

func set_quality(q: int) -> void:
	var vp := get_viewport()
	vp.scaling_3d_scale = [0.6, 0.8, 1.0][clampi(q, 0, 2)]
	vp.scaling_3d_mode = Viewport.SCALING_3D_MODE_FSR if q < 2 else Viewport.SCALING_3D_MODE_BILINEAR  # FSR 1 sharpens the upscale
	vp.msaa_3d = [Viewport.MSAA_DISABLED, Viewport.MSAA_2X, Viewport.MSAA_4X][clampi(q, 0, 2)]
	env.ssao_enabled = q >= 1; env.ssil_enabled = q >= 2; env.glow_enabled = q >= 1
	sun.shadow_enabled = true; sun.directional_shadow_max_distance = [25.0, 40.0, 60.0][clampi(q, 0, 2)]
	for i in lights_pool.size(): lights_pool[i].shadow_enabled = q >= 2 and i < 2
	var mob := OS.has_feature("mobile")
	RenderingServer.directional_shadow_atlas_set_size(([1024, 2048, 2048] if mob else [2048, 4096, 4096])[clampi(q, 0, 2)], true)
	RenderingServer.directional_soft_shadow_filter_set_quality([RenderingServer.SHADOW_QUALITY_HARD, RenderingServer.SHADOW_QUALITY_SOFT_VERY_LOW, RenderingServer.SHADOW_QUALITY_SOFT_LOW if mob else RenderingServer.SHADOW_QUALITY_SOFT_HIGH][clampi(q, 0, 2)])
	if mob: vp.scaling_3d_scale = [0.5, 0.67, 0.85][clampi(q, 0, 2)]   # phone screens are ~2300 px wide: render 3D below native, FSR upscales
	if mob: vp.msaa_3d = [Viewport.MSAA_DISABLED, Viewport.MSAA_2X, Viewport.MSAA_2X][clampi(q, 0, 2)]
	Engine.max_fps = [30, 60, 60][clampi(q, 0, 2)] if mob else 0
	# switch imported meshes to their generated LODs sooner (pixels of error allowed); phones can't tell at this size
	vp.mesh_lod_threshold = ([8.0, 4.0, 2.0] if mob else [4.0, 2.0, 1.0])[clampi(q, 0, 2)]
	if mob: env.glow_enabled = q >= 2

# ---------------- build/buy previews ----------------
func set_ghost(o: Dictionary, ok: bool) -> void:
	clear_ghost()
	ghost = ObjBuilder.build(self, o, lot)
	for sb in ghost.find_children("*", "StaticBody3D", true, false): sb.queue_free()
	var m := StandardMaterial3D.new(); m.albedo_color = Color(.45, .85, 1.0, .45) if ok else Color(1, .35, .35, .5); m.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA; m.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	for mi in ghost.find_children("*", "MeshInstance3D", true, false): mi.material_overlay = m; mi.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	lot_root.add_child(ghost); place_obj(ghost, o)
	var ring := MeshInstance3D.new(); var d := Lots.obj_dims(o); var bm := BoxMesh.new(); bm.size = Vector3(d[0], .02, d[1]); ring.mesh = bm; ring.position.y = .02
	var rm := StandardMaterial3D.new(); rm.albedo_color = Color(.3, .8, 1, .35) if ok else Color(1, .3, .3, .4); rm.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA; rm.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED; ring.material_override = rm
	ring.rotation.y = -ghost.rotation.y; ghost.add_child(ring)

func clear_ghost() -> void:
	if ghost: ghost.queue_free(); ghost = null

func preview(segs, col := Color(.4, .75, 1.0)) -> void:
	if preview_root: preview_root.queue_free(); preview_root = null
	if segs == null: return
	preview_root = Node3D.new(); lot_root.add_child(preview_root)
	var m := StandardMaterial3D.new(); m.albedo_color = Color(col, .55); m.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA; m.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	for sg in segs:
		var h: float = sg.get("hgt", WALL_H)
		_box(preview_root, Vector3(sg.w, h, sg.d), Vector3(sg.x, h / 2, sg.z), m, false)

# ---------------- objects ----------------
func load_model(name: String) -> PackedScene:
	return ObjBuilder.load_model(name)

func _aabb_of(n: Node3D) -> AABB:
	var box := AABB(); var first := true
	for mi in n.find_children("*", "MeshInstance3D", true, false):
		var bb: AABB = mi.get_aabb(); var tr: Transform3D = n.global_transform.affine_inverse() * mi.global_transform
		bb = tr * bb
		if first: box = bb; first = false
		else: box = box.merge(bb)
	return box

func add_obj(o: Dictionary) -> void:
	if obj_nodes.has(o.id): obj_nodes[o.id].queue_free()
	var n := ObjBuilder.build(self, o, lot)
	lot_root.add_child(n); obj_nodes[o.id] = n
	place_obj(n, o)
	# small things (vases, cups, books, rugs, flower beds…) don't need to cast shadows; on phones that pass is costly
	var d := Lots.obj_def(o)
	if d.get("onSurface") or d.get("smallObj") or d.get("flat") or d.get("food") or (int(d.get("w", 1)) * int(d.get("d", 1)) <= 1 and not d.get("solid")):
		for mi in n.find_children("*", "GeometryInstance3D", true, false): (mi as GeometryInstance3D).cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF

func place_obj(n: Node3D, o: Dictionary) -> void:
	var d := Lots.obj_def(o); var c := Lots.obj_center(o); var y := 0.0
	if d.get("onSurface") or d.get("food") or o.type == "dirty": y = Lots.surface_height_at(lot, int(o.x), int(o.y))
	if o.has("z"): y = float(o.z)
	n.position = Vector3(c.x, y, c.y); n.rotation.y = int(o.rot) * PI / 2

func remove_obj(o) -> void:
	if obj_nodes.has(o.id): obj_nodes[o.id].queue_free(); obj_nodes.erase(o.id)

func _on_event(name: String, args: Array) -> void:
	match name:
		"obj_added": if args[0] == lot: add_obj(args[1])
		"obj_removed": if args[0] == lot: remove_obj(args[1])
		"obj_changed": if lot.objects.has(args[0]): add_obj(args[0])

# ---------------- sims / pets ----------------
func sync(dt: float) -> void:
	var want := {}
	for s in G.S.sims:
		if s.get("dead") or s.get("offlot") or s.get("lotId") != lot.get("id") or s.get("atWork"): continue
		want[s.id] = true
		if not sim_views.has(s.id):
			var v := SimView.new(); lot_root.add_child(v); v.setup(s); sim_views[s.id] = v
		sim_views[s.id].sync(s, dt)
	for id in sim_views.keys():
		if not want.has(id): sim_views[id].queue_free(); sim_views.erase(id)
	var pw := {}
	for p in G.S.pets:
		if p.get("offlot") or p.get("lotId") != lot.get("id"): continue
		pw[p.id] = true
		if not pet_views.has(p.id):
			var pv := PetView.new(); lot_root.add_child(pv); pv.setup(p); pet_views[p.id] = pv
		pet_views[p.id].sync(p, dt)
	for id in pet_views.keys():
		if not pw.has(id): pet_views[id].queue_free(); pet_views.erase(id)
	# door swing when someone passes
	update_cutaway()

func world_of(x: float, y: float, h := 0.0) -> Vector3: return lot_root.to_global(Vector3(x, h, y))
