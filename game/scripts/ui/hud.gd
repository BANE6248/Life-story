class_name Hud
extends CanvasLayer
## Touch HUD for live mode: household portraits, clock/speed/funds, sim panel (needs/mood/skills/relationships/career/aspiration/info),
## action queue, mode buttons, camera controls, toasts, radial pie menus, modal dialogs, and hosts the other screens
## (title, Create-a-Sim, buy/build, phone, map, mini-games).

const NEED_N := {"hunger": ["🍔", "Hunger"], "energy": ["⚡", "Energy"], "bladder": ["🚽", "Bladder"], "hygiene": ["🛁", "Hygiene"], "fun": ["🎉", "Fun"], "social": ["💬", "Social"]}
const SELF_ACTS := [["self_pushups", "Do Push-Ups", "💪"], ["self_situps", "Do Sit-Ups", "🤸"], ["self_jog", "Go Jogging", "🏃"], ["self_meditate", "Meditate", "🧘"], ["self_cry", "Have a Good Cry", "😢"], ["self_calm", "Calm Down", "😮‍💨"], ["self_homework", "Do Homework", "📝"], ["self_phone", "Browse Phone", "📱"], ["self_dance", "Dance Solo", "💃"], ["self_daydream", "Daydream", "💭"]]
const MINI_N := {"cook": ["👩‍🍳", "Cooking"], "fish": ["🎣", "Fishing"], "garden": ["🌷", "Gardening"], "workout": ["🏋️", "Workout"], "rhythm": ["🎵", "Music"], "dance": ["💃", "Dance"], "paint": ["🎨", "Painting"], "repair": ["🔧", "Repair"], "quiz": ["📝", "Homework"], "arcade": ["🕹️", "Video Game"], "mix": ["🍸", "Mixology"], "darts": ["🎯", "Darts"], "pool": ["🎱", "Pool"], "chess": ["♟️", "Chess"], "cards": ["🃏", "Cards"], "hoops": ["🏀", "Hoops"], "shift": ["💼", "Work Shift"], "date": ["💞", "Date"]}

var modes_row: Control
var bb_done: Button
var root: Control
var live: Control
var hhbar: HBoxContainer
var clock_l: Label
var day_l: Label
var funds_l: Label
var speed_btns: Array[Button] = []
var simpanel: PanelContainer
var sp_img: TextureRect
var sp_name: Label
var sp_emo: PanelContainer
var sp_tabs: HBoxContainer
var sp_body: VBoxContainer
var sp_tab := "needs"
var sp_collapsed := false
var queue_box: HBoxContainer
var mini_btn: Button
var toasts: VBoxContainer
var pie_layer: Control
var modal_layer: Control
var screen_layer: Control
var portraits: Portraits
var buybuild: BuyBuild
var _panel_t := 0.0
var _hh_t := 0.0
var _queue_sig := ""
var _mini_sig := ""
var _modal_stack: Array = []
var title_screen: Control
var cas: CasScreen
var mini: MiniGame

func _ready() -> void:
	layer = 5
	portraits = Portraits.new(); add_child(portraits)
	root = Control.new(); root.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT); root.mouse_filter = Control.MOUSE_FILTER_IGNORE; root.theme = UIK.make_theme(); add_child(root)
	live = Control.new(); live.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT); live.mouse_filter = Control.MOUSE_FILTER_IGNORE; root.add_child(live); live.visible = false
	_build_live()
	buybuild = BuyBuild.new(); buybuild.hud = self; root.add_child(buybuild); buybuild.visible = false
	toasts = VBoxContainer.new(); toasts.custom_minimum_size = Vector2(440, 0); toasts.mouse_filter = Control.MOUSE_FILTER_IGNORE
	root.add_child(toasts); UIK.pin(toasts, Control.PRESET_CENTER_TOP, Vector2(0, 12))
	screen_layer = _layer(); pie_layer = _layer(); modal_layer = _layer()

func _layer() -> Control:
	var c := Control.new(); c.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT); c.mouse_filter = Control.MOUSE_FILTER_IGNORE; root.add_child(c); return c

# ======================= layout =======================
func _build_live() -> void:
	# household portraits (top-left)
	hhbar = UIK.hbox([], 8); live.add_child(hhbar); UIK.pin(hhbar, Control.PRESET_TOP_LEFT, Vector2(14, 12))
	# clock (top-right)
	var cp := VBoxContainer.new(); cp.add_theme_constant_override("separation", 2)
	clock_l = UIK.lbl("8:00 AM", "Bold", 26); clock_l.horizontal_alignment = HORIZONTAL_ALIGNMENT_RIGHT
	day_l = UIK.lbl("Mon · Day 1", "Small"); day_l.horizontal_alignment = HORIZONTAL_ALIGNMENT_RIGHT
	funds_l = UIK.lbl("§0", "Bold", 18); funds_l.horizontal_alignment = HORIZONTAL_ALIGNMENT_RIGHT; funds_l.add_theme_color_override("font_color", Color("#2f9e64"))
	var sp := UIK.hbox([], 4)
	for i in 4:
		var b := UIK.btn(["⏸", "▶", "⏩", "⏭"][i], func(): G.S.speed = i; if Game.I.mode != "live": Game.I.set_mode("live"))
		b.custom_minimum_size = Vector2(48, 42); speed_btns.append(b); sp.add_child(b)
	cp.add_child(UIK.hbox([UIK.vbox([clock_l, day_l], 0), funds_l]))
	cp.add_child(sp)
	var clock_panel := UIK.panel(cp)
	live.add_child(clock_panel); UIK.pin(clock_panel, Control.PRESET_TOP_RIGHT, Vector2(-14, 12))
	# modes (bottom-right row, icon over a word so every button says what it does)
	var modes := UIK.hbox([], 6)
	for m in [["🛋️", "Buy", "buy"], ["🔨", "Build", "build"], ["👗", "Style", "cas"], ["🗺️", "Map", "map"], ["📱", "Phone", "phone"], ["☰", "Menu", "menu"]]:
		modes.add_child(UIK.tile(m[0], m[1], func(): _mode_btn(m[2])))
	live.add_child(modes); UIK.pin(modes, Control.PRESET_BOTTOM_RIGHT, Vector2(-12, -10)); modes_row = modes
	# buy/build replace the mode row with one Done tile (the catalog bar needs the width)
	bb_done = UIK.tile("✔", "Done", func(): Game.I.set_mode("live")); bb_done.visible = false
	live.add_child(bb_done); UIK.pin(bb_done, Control.PRESET_BOTTOM_RIGHT, Vector2(-12, -10))
	# camera (right column under the clock)
	var camb := UIK.vbox([], 6)
	for c in [["⟲", func(): Game.I.rig.yaw -= PI / 4], ["⟳", func(): Game.I.rig.yaw += PI / 4], ["🧱", _cycle_walls], ["🎯", _focus_sel]]:
		var b := UIK.btn(c[0], c[1], "Round"); b.custom_minimum_size = Vector2(50, 50); camb.add_child(b)
	live.add_child(camb); UIK.pin(camb, Control.PRESET_TOP_RIGHT, Vector2(-14, 136))
	# sim panel (bottom-left)
	simpanel = PanelContainer.new(); simpanel.custom_minimum_size = Vector2(400, 0)
	var v := UIK.vbox([], 6)
	sp_img = TextureRect.new(); sp_img.custom_minimum_size = Vector2(64, 64); sp_img.expand_mode = TextureRect.EXPAND_IGNORE_SIZE; sp_img.stretch_mode = TextureRect.STRETCH_KEEP_ASPECT_CENTERED
	sp_img.gui_input.connect(func(e): if _is_tap(e): _focus_sel())
	sp_name = UIK.lbl("", "Bold", 19)
	sp_emo = UIK.chip("🙂 Fine")
	var collapse := UIK.btn("▾", func(): sp_collapsed = not sp_collapsed; render_panel()); collapse.custom_minimum_size = Vector2(38, 34)
	var head := UIK.hbox([_circle(sp_img), UIK.vbox([sp_name, sp_emo], 2)])
	var spacer := Control.new(); spacer.size_flags_horizontal = Control.SIZE_EXPAND_FILL; head.add_child(spacer); head.add_child(collapse)
	sp_tabs = UIK.hbox([], 4)
	sp_body = UIK.vbox([], 4)
	v.add_child(head); v.add_child(sp_tabs); v.add_child(sp_body)
	simpanel.add_child(v)
	live.add_child(simpanel); UIK.pin(simpanel, Control.PRESET_BOTTOM_LEFT, Vector2(12, -12))
	# queue (bottom, right of panel)
	queue_box = UIK.hbox([], 6); live.add_child(queue_box); UIK.pin(queue_box, Control.PRESET_BOTTOM_LEFT, Vector2(426, -14))
	mini_btn = UIK.btn("🎮 Play", _open_mini_for_sel, "Pri"); mini_btn.visible = false
	mini_btn.add_theme_font_size_override("font_size", 20); mini_btn.custom_minimum_size = Vector2(220, 56); live.add_child(mini_btn); UIK.pin(mini_btn, Control.PRESET_CENTER_BOTTOM, Vector2(60, -86))

func _circle(tr: TextureRect) -> Control:
	var p := PanelContainer.new(); var s := UIK.sbox(Color("#ffe3ee"), 40, Color.WHITE, 3); s.content_margin_left = 0; s.content_margin_right = 0; s.content_margin_top = 0; s.content_margin_bottom = 0
	p.add_theme_stylebox_override("panel", s); p.clip_children = CanvasItem.CLIP_CHILDREN_AND_DRAW; p.add_child(tr); return p

func _is_tap(e: InputEvent) -> bool:
	return (e is InputEventMouseButton and e.button_index == MOUSE_BUTTON_LEFT and not e.pressed) or (e is InputEventScreenTouch and not e.pressed)

# ======================= modes / flow =======================
func show_title() -> void:
	live.visible = false
	title_screen = TitleScreen.new(); title_screen.hud = self; screen_layer.add_child(title_screen)

func open_cas(opts: Dictionary) -> void:
	# building the studio and the Sim (body, morphs, clothes fitting) takes a moment: show the loading bar meanwhile
	var ld: LoadingScreen = Game.I.loading
	ld.begin("Create a Sim" if opts.get("mode") == "new" else ("Wardrobe" if opts.get("mode") == "wardrobe" else "Create a Sim"), "Setting up the studio")
	ld.step(.3); await ld.frame()
	if cas: cas.queue_free()
	cas = CasScreen.new(); cas.hud = self; cas.opts = opts
	live.visible = false; Game.I.world.visible = false
	get_viewport().disable_3d = true   # CAS renders its own studio viewport; the main 3D view is hidden behind it
	ld.step(.6, "Dressing your Sim"); await ld.frame()
	screen_layer.add_child(cas)
	ld.step(1.0, "Ready!"); await ld.frame()
	ld.end()

func cas_closed() -> void:
	cas = null; Game.I.world.visible = true; get_viewport().disable_3d = false
	if G.S is Dictionary and G.S.get("lotId") != null:
		live.visible = true; Game.I.set_mode("live")

func on_lot_entered(_lot) -> void:
	live.visible = Game.I.mode != "cas"
	refresh_all()

func on_mode(m: String, prev: String) -> void:
	close_pie()
	if prev in ["buy", "build"] and not (m in ["buy", "build"]): buybuild.close()
	simpanel.visible = m == "live"; queue_box.visible = m == "live"
	modes_row.visible = m == "live"; bb_done.visible = m in ["buy", "build"]
	if m in ["buy", "build"]: buybuild.open(m)
	live.visible = m in ["live", "buy", "build"]

func _mode_btn(m: String) -> void:
	match m:
		"buy", "build": Game.I.set_mode("live" if Game.I.mode == m else m)
		"cas":
			if Game.I.mode != "live": Game.I.set_mode("live")
			var lot = G.curLot()
			if lot.get("ownerHH") != G.S.activeHH: G.notify("Go home to edit your Sims in Create-a-Sim.", "👗"); return
			Game.I.set_mode("cas"); open_cas({"mode": "edit", "simId": G.S.selId})
		"map": Phone.open_map(self)
		"phone": Phone.open(self)
		"menu": Phone.open_menu(self)

func _cycle_walls() -> void:
	var w := Game.I.world; w.cut_mode = (w.cut_mode + 1) % 3; w.update_cutaway()
	G.notify("Walls: %s" % ["Up", "Cutaway", "Down"][w.cut_mode], "🧱")

func _focus_sel() -> void:
	var s = G.sim_by_id(G.S.selId)
	if s and s.get("lotId") == G.S.lotId and not s.get("offlot"): Game.I.rig.focus(Vector3(s.x, 0, s.y), 8.0)

func select_sim(s) -> void:
	if s == null or s.hh != G.S.activeHH or s.get("dead"): return
	G.S.selId = s.id
	if s.get("lotId") == G.S.lotId and not s.get("offlot") and not s.get("atWork"): Game.I.rig.focus(Vector3(s.x, 0, s.y))
	refresh_all()

func blocking() -> bool:
	return _modal_stack.size() > 0 and _modal_stack[-1].get_meta("pause", false) or (mini != null and mini.pauses)

func back() -> bool:
	if pie_open(): close_pie(); return true
	if _modal_stack.size(): close_modal(); return true
	if mini: mini.quit(); return true
	if buybuild.placing: buybuild.cancel_place(); return true
	if cas and cas.opts.get("mode") != "new": cas.done(); return true
	if Game.I.mode in ["buy", "build"]: Game.I.set_mode("live"); return true
	return false

# ======================= per-frame =======================
func tick(dt: float) -> void:
	if not live.visible: return
	var h = G.hh_by_id(G.S.activeHH)
	funds_l.text = G.fmt(h.funds if h else 0)
	clock_l.text = G.clock_str(G.S.t)
	day_l.text = "%s · Day %d" % [D.DAYN[G.dow(G.S.t)], G.day_of(G.S.t)]
	for i in 4: speed_btns[i].theme_type_variation = "Sel" if int(G.S.get("speed", 1)) == i else ""
	var s = G.sim_by_id(G.S.selId)
	# queue
	var items: Array = []
	if s:
		if s.get("cur"): items.append(s.cur)
		items.append_array(s.get("queue", []))
	var sig := ",".join(items.map(func(it): return str(it.uid))) + str(s.id if s else -1)
	if sig != _queue_sig:
		_queue_sig = sig; UIK.clear(queue_box)
		for i in items.size():
			var it = items[i]
			var b := UIK.btn(str(it.get("i", "❔")), func(): _cancel_item(s, it, i == 0 and s.get("cur") == it), "Round")
			b.custom_minimum_size = Vector2(54, 54) if i == 0 else Vector2(44, 44); b.tooltip_text = str(it.n)
			if i == 0 and s.get("cur") == it: b.add_theme_stylebox_override("normal", UIK.sbox(Color("#fff0f6"), 40, UIK.ACCENT, 3))
			queue_box.add_child(b)
		if items.size(): queue_box.add_child(UIK.lbl(str(items[0].n), "Small"))
	# mini-game prompt
	var mg := ""
	if s and s.get("cur") and s.get("miniGame") and G.S.settings.get("minigames", true) and not s.cur.get("miniDone"): mg = str(s.miniGame)
	elif s and s.get("atWork") and s.get("job") and not s.get("_shiftPlayed") and G.S.settings.get("minigames", true): mg = "shift"
	if mg != _mini_sig:
		_mini_sig = mg; mini_btn.visible = mg != "" and mini == null
		if mg != "": var mn = MINI_N.get(mg, ["🎮", "Mini-game"]); mini_btn.text = "%s  Play %s" % mn; Sfx.play("pop"); UIK.tween_in(mini_btn, .6)
	if mini: mini_btn.visible = false
	_panel_t -= dt; _hh_t -= dt
	if _panel_t <= 0: _panel_t = .5; render_panel()
	if _hh_t <= 0: _hh_t = 3.0; render_hh()

func _cancel_item(s, it, is_cur: bool) -> void:
	if is_cur: Sim.cancel_cur(s)
	else: s.queue.erase(it)
	_queue_sig = ""

func refresh_all() -> void: render_hh(); render_panel()

func render_hh() -> void:
	UIK.clear(hhbar)
	var h = G.hh_by_id(G.S.get("activeHH"))
	if h == null: return
	for id in h.members:
		var s = G.sim_by_id(id)
		if s == null or s.get("dead"): continue
		var tr := TextureRect.new(); tr.custom_minimum_size = Vector2(58, 58); tr.expand_mode = TextureRect.EXPAND_IGNORE_SIZE; tr.stretch_mode = TextureRect.STRETCH_KEEP_ASPECT_CENTERED
		portraits.portrait(s, tr)
		var c := _circle(tr)
		if s.id == G.S.selId: c.get_theme_stylebox("panel").border_color = UIK.ACCENT
		var em: Dictionary = D.EMO.get(s.emotion, D.EMO.fine)
		var wrap := Control.new(); wrap.custom_minimum_size = Vector2(62, 62); wrap.add_child(c)
		var dot := UIK.lbl(em.i, "", 16); dot.position = Vector2(42, 40); wrap.add_child(dot)
		if s.get("atWork") or s.get("offlot") or s.get("lotId") != G.S.lotId:
			var w := UIK.lbl("🎒" if s.get("atWork") and s.get("school") else ("💼" if s.get("atWork") else "🏠"), "", 15); w.position = Vector2(0, 40); wrap.add_child(w)
		wrap.gui_input.connect(func(e): if _is_tap(e): Sfx.play("click"); select_sim(s))
		hhbar.add_child(wrap)
	for p in G.S.pets:
		if p.hh != h.id: continue
		var b := UIK.btn("🐶" if p.kind == "dog" else "🐱", func(): if p.lotId == G.S.lotId and not p.get("offlot"): Game.I.rig.focus(Vector3(p.x, 0, p.y)), "Round")
		b.custom_minimum_size = Vector2(50, 50); hhbar.add_child(b)

func render_panel() -> void:
	var s = G.sim_by_id(G.S.selId)
	if s == null or Game.I.mode != "live": simpanel.visible = false; return
	simpanel.visible = true
	portraits.portrait(s, sp_img)
	sp_name.text = "%s %s" % [s.first, s.last]
	var em: Dictionary = D.EMO.get(s.emotion, D.EMO.fine)
	(sp_emo.get_child(0) as Label).text = "%s %s" % [em.i, em.n]
	var es := UIK.sbox(Color(em.c).lightened(.55), 12); es.content_margin_left = 8; es.content_margin_right = 8; es.content_margin_top = 2; es.content_margin_bottom = 2
	sp_emo.add_theme_stylebox_override("panel", es)
	UIK.clear(sp_tabs); UIK.clear(sp_body)
	if sp_collapsed: sp_tabs.visible = false; sp_body.visible = false; return
	sp_tabs.visible = true; sp_body.visible = true
	for t in [["needs", "❤️"], ["mood", "😊"], ["skills", "⭐"], ["rel", "👥"], ["career", "💼"], ["asp", "🏆"], ["info", "🧬"]]:
		var b := UIK.btn(t[1], func(): sp_tab = t[0]; render_panel(), "Sel" if sp_tab == t[0] else ""); b.custom_minimum_size = Vector2(48, 38); sp_tabs.add_child(b)
	match sp_tab:
		"needs":
			var g := GridContainer.new(); g.columns = 2; g.add_theme_constant_override("h_separation", 14); g.add_theme_constant_override("v_separation", 6)
			for k in ["hunger", "energy", "bladder", "hygiene", "fun", "social"]:
				var b := UIK.bar(s.needs[k]); b.custom_minimum_size = Vector2(130, 12)
				g.add_child(UIK.hbox([UIK.lbl(NEED_N[k][0], "", 18), UIK.vbox([UIK.lbl(NEED_N[k][1], "Small"), b], 0)], 6))
			sp_body.add_child(g)
		"mood":
			var ms: Array = s.moodlets.duplicate(); ms.append_array(s.get("autoMoodlets", []))
			sp_body.add_child(UIK.lbl("%s %s" % [em.i, em.n], "Bold"))
			var f := HFlowContainer.new(); f.custom_minimum_size.x = 370
			for m in ms:
				var e: Dictionary = D.EMO.get(m.emo, D.EMO.fine)
				f.add_child(UIK.chip("%s %s%s" % [e.i, m.n, (" +%d" % m.w) if m.w > 1 else ""], Color(e.c).lightened(.6)))
			if ms.is_empty(): f.add_child(UIK.lbl("No moodlets right now.", "Small"))
			sp_body.add_child(f)
		"skills":
			var ks: Array = s.skills.keys().filter(func(k): return D.SKILLS.has(k))
			if ks.is_empty(): sp_body.add_child(UIK.lbl("No skills yet — try reading, cooking, working out…", "Small"))
			var g := GridContainer.new(); g.columns = 2; g.add_theme_constant_override("h_separation", 14)
			for k in ks:
				var l := G.skill_lvl(s, k); var xp: float = s.skills[k]; var a: float = D.SKILL_XP[l] if l < D.SKILL_XP.size() else 0.0; var b2: float = D.SKILL_XP[l + 1] if l + 1 < D.SKILL_XP.size() else a + 1
				var bar := UIK.bar((xp - a) / maxf(b2 - a, 1) * 100.0, Color("#b98cff")); bar.custom_minimum_size = Vector2(120, 9)
				g.add_child(UIK.hbox([UIK.lbl(D.SKILLS[k].i, "", 18), UIK.vbox([UIK.lbl("%s  Lv %d" % [D.SKILLS[k].n, l], "Small"), bar], 0)], 6))
			sp_body.add_child(g)
		"rel":
			var rows := UIK.vbox([], 4); var n := 0
			var keys: Array = G.S.rels.keys(); keys.sort_custom(func(a, b): return absf(G.S.rels[a].get("f", 0)) + absf(G.S.rels[a].get("r", 0)) > absf(G.S.rels[b].get("f", 0)) + absf(G.S.rels[b].get("r", 0)))
			for k in keys:
				var ids: PackedStringArray = k.split("_"); var a := int(ids[0]); var c := int(ids[1])
				if a != s.id and c != s.id: continue
				var oid := c if a == s.id else a
				var o = G.sim_by_id(oid)
				if o == null or o.get("dead") or not G.S.rels[k].get("met"): continue
				var r: Dictionary = G.S.rels[k]
				var fb := UIK.bar((r.get("f", 0) + 100) / 2.0, Color("#4fc3f7")); fb.custom_minimum_size = Vector2(110, 8)
				var rb := UIK.bar(clampf(r.get("r", 0), 0, 100), Color("#ff6fa8")); rb.custom_minimum_size = Vector2(110, 8)
				var tr := TextureRect.new(); tr.custom_minimum_size = Vector2(36, 36); tr.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
				portraits.portrait(o, tr)
				var row := UIK.hbox([_circle(tr), UIK.vbox([UIK.lbl("%s · %s" % [o.first, G.rel_label(r, s.id, o.id)], "Small"), UIK.hbox([fb, rb], 4)], 1)])
				rows.add_child(row); n += 1
				if n >= 8: break
			if n == 0: rows.add_child(UIK.lbl("No relationships yet — go say hi!", "Small"))
			var sc := UIK.scroll(rows, false, true); sc.custom_minimum_size = Vector2(380, 150); sp_body.add_child(sc)
		"career":
			if s.get("school"):
				sp_body.add_child(UIK.lbl("🎒 School · Grade %s" % Life.grade_of(s), "Bold"))
				sp_body.add_child(UIK.bar((s.school.perf + 100) / 2.0, Color("#7fe0d0")))
				sp_body.add_child(UIK.lbl("Weekdays 8 AM–3 PM. Homework today: %d%%" % int(s.school.get("hw", 0)), "Small"))
			elif s.get("job"):
				var c: Dictionary = D.CAREERS[s.job.id]
				sp_body.add_child(UIK.lbl("%s %s  (%s Lv %d)" % [c.i, c.titles[s.job.lvl], c.n, s.job.lvl + 1], "Bold"))
				sp_body.add_child(UIK.lbl("%s · %d:00–%d:00 · %s/hr" % [" ".join(c.days.map(func(d): return D.DAYN[int(d)])), c.start, int(c.start + c.len) % 24, G.fmt(c.pay[s.job.lvl])], "Small"))
				sp_body.add_child(UIK.bar((s.job.perf + 100) / 2.0, Color("#ffb74d")))
				var tb := UIK.hbox([], 4)
				for t in [["slack", "😴 Slack"], ["normal", "🙂 Normal"], ["hard", "🔥 Hard"]]:
					tb.add_child(UIK.btn(t[1], func(): s.job.tone = t[0]; render_panel(), "Sel" if s.job.get("tone", "normal") == t[0] else ""))
				sp_body.add_child(tb)
			else:
				sp_body.add_child(UIK.lbl("No job yet.", "Small"))
				sp_body.add_child(UIK.btn("💼 Find a Job", func(): Phone.open_jobs(self, s), "Pri"))
		"asp":
			var a = D.ASP.get(s.asp)
			if a:
				sp_body.add_child(UIK.lbl("%s %s · Milestone %d/4 · ✨ %d" % [a.i, a.n, mini(s.aspMs + 1, 4), int(s.sat)], "Bold"))
				if s.aspMs < 4:
					for g in a.ms[s.aspMs]:
						var ok := false
						if g[1] is Callable: ok = G.truthy(g[1].call(s))
						sp_body.add_child(UIK.lbl(("✅ " if ok else "⬜ ") + str(g[0]), "Small"))
				else: sp_body.add_child(UIK.lbl("🏆 Aspiration complete!", "Small"))
			var wh: Array = s.get("whims", [])
			if wh.size():
				var f := HFlowContainer.new()
				for w in wh: f.add_child(UIK.chip("💭 %s" % w.get("n", "")))
				sp_body.add_child(f)
			sp_body.add_child(UIK.btn("🎁 Rewards Store", func(): Phone.open_rewards(self, s)))
		"info":
			sp_body.add_child(UIK.lbl("%s · %s%s" % [Sim.AGE_N[s.age], "Female" if s.gender == "f" else "Male", " · 🤰 Pregnant" if s.get("pregnant") else ""], "Small"))
			var f := HFlowContainer.new(); f.custom_minimum_size.x = 370
			for t in s.traits: if D.TRAITS.has(t): f.add_child(UIK.chip("%s %s" % [D.TRAITS[t].i, D.TRAITS[t].n]))
			sp_body.add_child(f)
			var bw := UIK.hbox([UIK.lbl("Weight", "Small"), UIK.bar(s.fat, Color("#ffcc80")), UIK.lbl("Muscle", "Small"), UIK.bar(s.muscle, Color("#90caf9"))])
			for c in bw.get_children(): if c is ProgressBar: c.custom_minimum_size.x = 90
			sp_body.add_child(bw)

# ======================= toasts =======================
func toast(n: Dictionary) -> void:
	var p := UIK.panel(UIK.lbl("%s  %s" % [n.get("icon", "💬"), n.get("text", "")], "", 15))
	(p.get_child(0) as Label).autowrap_mode = TextServer.AUTOWRAP_WORD_SMART; (p.get_child(0) as Label).custom_minimum_size.x = 400
	p.mouse_filter = Control.MOUSE_FILTER_STOP
	p.gui_input.connect(func(e):
		if _is_tap(e):
			var s = G.sim_by_id(n.get("sim")) if n.get("sim") != null else null
			if s and s.hh == G.S.activeHH: select_sim(s)
			p.queue_free())
	toasts.add_child(p); toasts.move_child(p, 0); Sfx.play("notify")
	while toasts.get_child_count() > 4: toasts.get_child(toasts.get_child_count() - 1).queue_free(); break
	UIK.tween_in(p, .9)
	var tw := p.create_tween(); tw.tween_interval(5.0); tw.tween_property(p, "modulate:a", 0.0, .5); tw.tween_callback(p.queue_free)

# ======================= pie menu =======================
func pie_open() -> bool: return pie_layer.get_child_count() > 0
func close_pie() -> void:
	UIK.clear(pie_layer); pie_layer.mouse_filter = Control.MOUSE_FILTER_IGNORE

func pie(sp: Vector2, title: String, items: Array) -> void:
	close_pie()
	pie_layer.mouse_filter = Control.MOUSE_FILTER_STOP
	var bg := ColorRect.new(); bg.color = Color(.12, .04, .08, .3); bg.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT); pie_layer.add_child(bg)
	bg.gui_input.connect(func(e): if _is_tap(e): close_pie())
	var vs := root.get_viewport_rect().size
	var n := items.size()
	# two columns either side of the title (a ring of big buttons overlapped once text got larger)
	var t := UIK.panel(UIK.lbl(title, "Bold", 18), Color(UIK.INK, .88)); (t.get_child(0) as Label).add_theme_color_override("font_color", Color.WHITE)
	pie_layer.add_child(t); t.reset_size()
	var btns: Array[Button] = []
	for i in n:
		var it: Dictionary = items[i]
		var b := UIK.btn("%s %s" % [it.get("i", ""), it.n], func():
			if not it.get("keep"): close_pie()
			it.fn.call(), "Sel" if it.get("cat") else "")
		b.add_theme_font_size_override("font_size", 18); b.custom_minimum_size.y = 48
		pie_layer.add_child(b); b.reset_size(); btns.append(b)
	var nl := int(ceil(n / 2.0)); var gap := 8.0; var rowh := 48.0 + gap
	var wl := 0.0; var wr := 0.0
	for i in n:
		if i < nl: wl = maxf(wl, btns[i].size.x)
		else: wr = maxf(wr, btns[i].size.x)
	var colh := nl * rowh - gap
	var half := t.size.x / 2 + 14
	var c := Vector2(clampf(sp.x, wl + half + 10, vs.x - wr - half - 10), clampf(sp.y, colh / 2 + 10, vs.y - colh / 2 - 10))
	t.position = c - t.size / 2
	for i in n:
		var b := btns[i]; var left := i < nl; var row := i if left else i - nl
		var rows := nl if left else n - nl
		var y := c.y - (rows * rowh - gap) / 2 + row * rowh
		var pos := Vector2(c.x - half - b.size.x if left else c.x + half, y)
		b.position = c - b.size / 2; b.modulate.a = 0
		var tw := b.create_tween().set_parallel(); tw.tween_property(b, "position", pos, .16).set_trans(Tween.TRANS_BACK).set_ease(Tween.EASE_OUT).set_delay(i * .015); tw.tween_property(b, "modulate:a", 1.0, .12).set_delay(i * .015)
	Sfx.play("pop")

# ======================= modal =======================
func modal(title: String, body: Control, opts := {}) -> PanelContainer:
	var ov := ColorRect.new(); ov.color = Color(.15, .05, .1, .35); ov.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT); ov.mouse_filter = Control.MOUSE_FILTER_STOP
	ov.set_meta("pause", opts.get("pause", true))
	if not opts.get("sticky"): ov.gui_input.connect(func(e): if _is_tap(e): close_modal())
	modal_layer.add_child(ov); _modal_stack.append(ov)
	var p := PanelContainer.new()
	var v := UIK.vbox([], 10)
	var head := UIK.hbox([UIK.lbl(title, "Title", 24)])
	var sp := Control.new(); sp.size_flags_horizontal = Control.SIZE_EXPAND_FILL; head.add_child(sp)
	if not opts.get("sticky"): var x := UIK.btn("✕", close_modal); x.custom_minimum_size = Vector2(40, 40); head.add_child(x)
	v.add_child(head)
	var vs := root.get_viewport_rect().size
	var maxh: float = opts.get("h", vs.y - 120)
	body.size_flags_horizontal = Control.SIZE_EXPAND_FILL  # let tab rows / flow content use the full panel width
	var sc := UIK.scroll(body, false, true); sc.custom_minimum_size = Vector2(opts.get("w", 560), 0)
	v.add_child(sc)
	p.add_child(v); ov.add_child(p)
	p.mouse_filter = Control.MOUSE_FILTER_STOP
	await get_tree().process_frame
	if not is_instance_valid(p): return p
	var bh := minf(body.get_combined_minimum_size().y, maxh)
	sc.custom_minimum_size.y = bh
	p.reset_size(); p.position = (vs - p.size) / 2
	UIK.tween_in(p, .92)
	return p

func close_modal() -> void:
	if _modal_stack.is_empty(): return
	var ov = _modal_stack.pop_back(); if is_instance_valid(ov): ov.queue_free()

func close_all_modals() -> void:
	while _modal_stack.size(): close_modal()

func confirm(title: String, text: String, yes: Callable) -> void:
	var l := UIK.lbl(text); l.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART; l.custom_minimum_size.x = 420
	modal(title, UIK.vbox([l, UIK.hbox([UIK.btn("Yes", func(): close_modal(); yes.call(), "Pri"), UIK.btn("No", close_modal)])]), {"w": 440})

func prompt(title: String, val: String, cb: Callable) -> void:
	var le := LineEdit.new(); le.text = val; le.custom_minimum_size.x = 360
	modal(title, UIK.vbox([le, UIK.btn("OK", func(): close_modal(); cb.call(le.text.strip_edges()), "Pri")]), {"w": 400})
	le.grab_focus.call_deferred()

func on_ui_request(args: Array) -> void:
	var what: String = args[0]; var s = G.sim_by_id(args[1]) if args.size() > 1 and (args[1] is int or args[1] is float) else (args[1] if args.size() > 1 else null)
	match what:
		"jobs": Phone.open_jobs(self, s if s is Dictionary else G.sim_by_id(G.S.selId))
		"shop_online": Phone.open_shop(self)
		"boutique", "cas":
			Game.I.set_mode("cas"); open_cas({"mode": "wardrobe" if what == "boutique" else "edit", "simId": G.S.selId})
		"map": Phone.open_map(self)

# ======================= live taps =======================
func tap_live(sp: Vector2, hit: Dictionary) -> void:
	var s = G.sim_by_id(G.S.selId)
	if hit.is_empty(): return
	if hit.kind == "sim":
		var t = hit.s
		if t == null: return
		if t.hh == G.S.activeHH and t.id != G.S.selId:
			if s == null or s.get("lotId") != G.S.lotId: select_sim(t); return
			sim_menu(sp, s, t); return
		if s and t.id == s.id: self_menu(sp, t); return
		if s: sim_menu(sp, s, t)
		return
	if s == null or s.get("lotId") != G.S.lotId or s.get("offlot") or s.get("atWork"):
		if s and s.get("atWork"): G.notify("%s is at %s." % [s.first, "school" if s.get("school") else "work"], "💼")
		return
	match hit.kind:
		"pet": pet_menu(sp, s, hit.p)
		"obj": obj_menu(sp, s, hit.o)
		"ground":
			var x := int(floor(hit.x)); var y := int(floor(hit.y)); var lot = G.curLot()
			if x < 0 or y < 0 or x >= lot.w or y >= lot.h: return
			pie(sp, "Here", [{"n": "Go Here", "i": "👣", "fn": func(): Sim.queue_act(s, "goto", {"x": x, "y": y, "interrupt": true})},
				{"n": "Run Here", "i": "🏃", "fn": func(): Sim.queue_act(s, "goto", {"x": x, "y": y, "label": "Run Here", "run": true, "interrupt": true})}])

func obj_menu(sp: Vector2, s, o) -> void:
	var d := Lots.obj_def(o); var items := []
	for aid in d.get("acts", []):
		var a = Sim.ACT.get(aid)
		if a == null: continue
		if a.has("ages") and not a.ages.has(s.age): continue
		if aid == "repair" and not o.state.get("broken"): continue
		var label: String = a.n.call({}) if a.n is Callable else str(a.n)
		if a.get("menu"): items.append({"n": label, "i": a.i, "cat": 1, "keep": 1, "fn": func(): sub_menu(sp, s, o, aid)}); continue
		if a.get("targetSim"): items.append({"n": label + "…", "i": a.i, "cat": 1, "keep": 1, "fn": func(): pick_partner(sp, s, o, aid)}); continue
		items.append({"n": label, "i": a.i, "fn": func(): Sim.queue_act(s, aid, {"objId": o.id})})
	if d.get("crib"):
		var b = Acts.baby_in_crib(o)
		if b: items.append({"n": "Feed/Care %s" % b.first, "i": "🍼", "fn": func(): Sim.queue_act(s, "check_baby", {"objId": o.id})})
	var stt: Dictionary = o.get("state", {})
	if o.type == "pet_bowl" or d.get("petBowl"): items.append({"n": "Food: %d%%" % int(stt.get("food", 0)), "i": "🥣", "fn": func(): pass})
	if o.type == "garden" and stt.get("crop") != null: var cr: Dictionary = D.CROPS[int(stt.crop)]; items.append({"n": "%s: %d%%" % [cr.n, int(stt.get("grow", 0))], "i": cr.i, "fn": func(): pass})
	if stt.get("broken") and not d.get("acts", []).has("repair"): items.append({"n": "Repair", "i": "🔧", "fn": func(): Sim.queue_act(s, "repair", {"objId": o.id})})
	if items.is_empty(): items.append({"n": "Nothing to do", "i": "🤷", "fn": func(): pass})
	pie(sp, str(d.name) + (" (Broken)" if stt.get("broken") else ""), items)

func sub_menu(sp: Vector2, s, o, aid: String) -> void:
	var a = Sim.ACT[aid]; var items := []
	match a.menu:
		"meals", "grill":
			var lst: Array = D.GRILL_MEALS if a.menu == "grill" else D.MEALS; var lvl := G.skill_lvl(s, "cooking")
			for m in lst.filter(func(m): return m.lvl <= lvl):
				items.append({"n": "%s (§%d)" % [m.n, m.cost], "i": m.i, "fn": func(): Sim.queue_act(s, aid, {"objId": o.id, "meal": m.id, "servings": 1, "label": "Cook " + m.n, "icon": m.i})})
				items.append({"n": "%s ×4 (§%d)" % [m.n, roundi(m.cost * 2.2)], "i": "👪", "fn": func(): Sim.queue_act(s, aid, {"objId": o.id, "meal": m.id, "servings": 4, "label": "Cook Group " + m.n, "icon": m.i})})
			items = items.slice(0, 14)
		"tv":
			for i in Acts.TV_CH.size(): var c = Acts.TV_CH[i]; items.append({"n": c[0], "i": c[1], "fn": func(): Sim.queue_act(s, aid, {"objId": o.id, "ch": i, "label": "Watch " + c[0], "icon": c[1]})})
		"books":
			for i in Acts.BOOKS.size(): var bk = Acts.BOOKS[i]; items.append({"n": bk[0], "i": bk[1], "fn": func(): Sim.queue_act(s, aid, {"objId": o.id, "book": i, "label": "Read " + bk[0], "icon": bk[1]})})
		"outfits":
			for oc in D.OUTFIT_CATS: items.append({"n": oc[2], "i": oc[1], "fn": func(): Sim.queue_act(s, "change_outfit", {"objId": o.id, "cat": oc[0], "label": "Change into " + oc[2], "icon": oc[1]})})
		"drinks":
			for dr in D.DRINKS: items.append({"n": dr.n, "i": dr.i, "fn": func(): Sim.queue_act(s, aid, {"objId": o.id, "drink": dr.id, "label": "Mix " + dr.n, "icon": dr.i})})
		"crops":
			for i in D.CROPS.size(): var cr = D.CROPS[i]; items.append({"n": "%s (§%d)" % [cr.n, cr.get("cost", 5)], "i": cr.i, "fn": func(): Sim.queue_act(s, aid, {"objId": o.id, "crop": i, "label": "Plant " + cr.n, "icon": cr.i})})
	if items.is_empty(): items.append({"n": "Go", "i": "▶", "fn": func(): Sim.queue_act(s, aid, {"objId": o.id})})
	pie(sp, str(a.n).replace("…", ""), items)

func pick_partner(sp: Vector2, s, o, aid: String) -> void:
	var cands: Array = G.S.sims.filter(func(t): return t != s and t.get("lotId") == G.S.lotId and not t.get("offlot") and not t.get("atWork") and Sim.is_adultish(t) and G.rel(s.id, t.id).get("r", 0) >= 20)
	if cands.is_empty(): close_pie(); G.notify("No one here is close enough romantically.", "💔"); return
	pie(sp, "With…", cands.map(func(t): return {"n": t.first, "i": "💞", "fn": func(): Sim.queue_act(s, aid, {"objId": o.id, "target": t.id})}))

func sim_menu(sp: Vector2, s, t) -> void:
	if t.age == "baby": pie(sp, t.first, [{"n": "Visit crib", "i": "👶", "fn": func(): pass}]); return
	var opts: Array = Acts.social_options(s, t); var cats := {}
	for x in opts:
		if not cats.has(x.c): cats[x.c] = []
		cats[x.c].append(x)
	var items := []
	for c in D.SOCIAL_CATS:
		if not cats.has(c[0]): continue
		var lst: Array = cats[c[0]]
		items.append({"n": c[2], "i": c[1], "cat": 1, "keep": 1, "fn": func(): pie(sp, c[2], lst.map(func(x): return {"n": x.n, "i": x.i, "fn": func(): Acts.queue_social(s, t, x.id)}))})
	items.append({"n": "Info", "i": "ℹ️", "fn": func(): sim_info(t)})
	if Sim.is_adultish(s) and Sim.is_adultish(t) and t.hh != s.hh:
		items.append({"n": "Go on a Date", "i": "💞", "fn": func(): Phone.date_with(self, s, t)})
	if t.hh == G.S.activeHH: items.append({"n": "Select", "i": "👆", "fn": func(): select_sim(t)})
	pie(sp, "%s · %s" % [t.first, G.rel_label(G.rel(s.id, t.id), s.id, t.id)], items)

func self_menu(sp: Vector2, s) -> void:
	var items := []
	for x in SELF_ACTS:
		var a = Sim.ACT.get(x[0])
		if a == null: continue
		if a.has("avail") and a.avail is Callable and not a.avail.call(s): continue
		if x[0] == "self_homework" and not s.get("school"): continue
		if x[0] == "self_cry" and s.emotion != "sad": continue
		if x[0] == "self_calm" and not (s.emotion in ["angry", "tense"]): continue
		items.append({"n": x[1], "i": x[2], "fn": func(): Sim.queue_act(s, x[0])})
	items.append({"n": "Change Outfit", "i": "👗", "cat": 1, "keep": 1, "fn": func(): pie(sp, "Outfit", D.OUTFIT_CATS.map(func(oc): return {"n": oc[2], "i": oc[1], "fn": func(): s.outfitCat = oc[0]; Sim.fire_event(s, "outfit")}))})
	items.append({"n": "Phone", "i": "📱", "fn": func(): Phone.open(self)})
	pie(sp, s.first, items)

func pet_menu(sp: Vector2, s, p) -> void:
	var items := []
	for x in [["pet_pet", "Pet", "🫳"], ["play_pet", "Play", "🎾"], ["cuddle_pet", "Cuddle", "🤗"], ["groom_pet", "Groom", "🪮"], ["train_pet", "Train", "🎓"], ["scold_pet", "Scold", "☝️"]]:
		items.append({"n": x[1], "i": x[2], "fn": func(): Sim.queue_act(s, x[0], {"pet": p.id})})
	if p.kind == "dog" and p.hh == s.hh: items.append({"n": "Walk", "i": "🦮", "fn": func(): Sim.queue_act(s, "walk_dog", {"pet": p.id})})
	items.append({"n": "Info", "i": "ℹ️", "fn": func(): pet_info(p)})
	pie(sp, "%s the %s" % [p.name, p.breed], items)

func pet_info(p) -> void:
	var v := UIK.vbox([UIK.lbl("%s · %s%s" % [p.breed, p.trait, (" · Training %d%%" % int(p.trained)) if p.get("trained") else ""], "Small")])
	for k in p.needs: v.add_child(UIK.lbl(str(k).capitalize(), "Small")); v.add_child(UIK.bar(p.needs[k]))
	modal("%s %s" % ["🐶" if p.kind == "dog" else "🐱", p.name], v, {"w": 380})

func sim_info(t) -> void:
	var s = G.sim_by_id(G.S.selId); var hh = G.hh_by_id(t.hh)
	var tr := TextureRect.new(); tr.custom_minimum_size = Vector2(110, 110); tr.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
	portraits.portrait(t, tr)
	var info := UIK.vbox([UIK.lbl("%s %s" % [t.first, t.last], "Bold", 20)])
	var home := "Townie"
	if hh and hh.get("lotId") != null: home = "Lives at " + str(G.lot_by_id(hh.lotId).name)
	info.add_child(UIK.lbl("%s · %s" % [Sim.AGE_N[t.age], home], "Small"))
	var f := HFlowContainer.new(); f.custom_minimum_size.x = 330
	for x in t.traits: if D.TRAITS.has(x): f.add_child(UIK.chip("%s %s" % [D.TRAITS[x].i, D.TRAITS[x].n]))
	info.add_child(f)
	var job := "Unemployed"
	if t.get("job"): job = "%s %s" % [D.CAREERS[t.job.id].i, D.CAREERS[t.job.id].titles[t.job.lvl]]
	elif t.get("school"): job = "🎒 Student"
	info.add_child(UIK.lbl(job, "Small"))
	if s and s.id != t.id:
		var r := G.rel(s.id, t.id)
		info.add_child(UIK.lbl("%s · Friendship %d · Romance %d" % [G.rel_label(r, s.id, t.id), int(r.get("f", 0)), int(r.get("r", 0))], "Small"))
	var em: Dictionary = D.EMO.get(t.emotion, D.EMO.fine)
	info.add_child(UIK.lbl("Mood: %s %s" % [em.i, em.n], "Small"))
	modal("Sim Info", UIK.hbox([_circle(tr), info], 14), {"w": 480})

# ======================= buy / build taps (delegated) =======================
func tap_buy(sp: Vector2, hit: Dictionary) -> void: buybuild.tap(sp, hit)
func tap_build(sp: Vector2, hit: Dictionary) -> void: buybuild.tap(sp, hit)

# ======================= mini-games =======================
func _open_mini_for_sel() -> void:
	var s = G.sim_by_id(G.S.selId)
	if s == null: return
	if s.get("atWork") and s.get("job") and not s.get("_shiftPlayed"): start_minigame(["shift", s.id]); return
	if not s.get("miniGame") or not s.get("cur"): return
	start_minigame([s.miniGame, s.id])

func start_minigame(args: Array) -> void:
	if mini: return
	var s = G.sim_by_id(args[1]) if args.size() > 1 else G.sim_by_id(G.S.selId)
	if s == null: return
	mini = MiniGame.create(str(args[0]), s, args[2] if args.size() > 2 else {})
	mini.hud = self
	mini.finished.connect(_mini_done)
	screen_layer.add_child(mini)
	mini_btn.visible = false

func _mini_done(kind: String, s: Dictionary, score: float) -> void:
	mini = null; _mini_sig = ""
	MiniGame.apply_result(kind, s, score)
