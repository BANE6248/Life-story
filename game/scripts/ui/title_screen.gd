class_name TitleScreen
extends Control
## Title: static painted backdrop (pre-rendered, see tools/pipeline/title_bg.py), logo, New Game / Continue / Load.
## No 3D is rendered while it is up, and the frame rate is capped: it used to orbit a live lot and lagged on phones.

var hud: Hud
var _prev_fps := 0

func _ready() -> void:
	set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT); mouse_filter = Control.MOUSE_FILTER_STOP
	Life.new_world()   # world data for New Game / Quick Start (no lot is built here)
	G.S.t = G.DAY + 17.6 * 60
	Game.I.rig.input_enabled = false
	if OS.get_cmdline_user_args().has("bgshot"):   # tools: render the 3D backdrop alone for title_bg.py
		_bgshot(); return
	set_process(false)
	get_viewport().disable_3d = true
	_prev_fps = Engine.max_fps; Engine.max_fps = 30
	var bg := TextureRect.new(); bg.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT); bg.mouse_filter = Control.MOUSE_FILTER_IGNORE
	bg.expand_mode = TextureRect.EXPAND_IGNORE_SIZE; bg.stretch_mode = TextureRect.STRETCH_KEEP_ASPECT_COVERED
	if ResourceLoader.exists("res://assets/ui/title_bg.jpg"): bg.texture = load("res://assets/ui/title_bg.jpg")
	else: var g := GradientTexture2D.new(); g.gradient = Gradient.new(); g.gradient.colors = [Color("#fde7ef"), Color("#e9d4f0")]; bg.texture = g
	add_child(bg)
	# soft gradient veil on the left
	var veil := ColorRect.new(); veil.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT); veil.mouse_filter = Control.MOUSE_FILTER_IGNORE
	var sh := Shader.new(); sh.code = "shader_type canvas_item; void fragment(){ float a = smoothstep(.62, 0., UV.x) * .78; COLOR = vec4(1.0, .93, .96, a); }"
	var sm := ShaderMaterial.new(); sm.shader = sh; veil.material = sm; add_child(veil)
	var v := UIK.vbox([], 10)
	var logo := UIK.lbl("Life Story", "Title", 64); logo.add_theme_color_override("font_color", Color("#3b2733"))
	var tag := UIK.lbl("Live every chapter.", "", 22); tag.add_theme_color_override("font_color", UIK.ACCENT.darkened(.15))
	v.add_child(logo); v.add_child(tag)
	v.add_child(Control.new())
	var last := -1; var best := 0.0
	for i in 3:
		var m = G.save_meta(i)
		if m and float(m.get("date", 0)) > best: best = float(m.date); last = i
	if last >= 0:
		var c := UIK.btn("▶  Continue", func(): _go(); Game.I.load_slot(last), "Pri"); c.custom_minimum_size = Vector2(300, 54); c.add_theme_font_size_override("font_size", 22); v.add_child(c)
	var n := UIK.btn("✨  New Game", _new_game, "Pri" if last < 0 else ""); n.custom_minimum_size = Vector2(300, 54); n.add_theme_font_size_override("font_size", 22); v.add_child(n)
	if last >= 0:
		var l := UIK.btn("📂  Load Game", func(): Phone.save_slots(hud, false)); l.custom_minimum_size = Vector2(300, 48); v.add_child(l)
	var q := UIK.btn("⚡  Quick Start", func(): _go(); G.S.sims.clear(); Game.I.quick_start(randi())); q.custom_minimum_size = Vector2(300, 48); v.add_child(q)
	add_child(v); UIK.pin(v, Control.PRESET_CENTER_LEFT, Vector2(64, -12))
	var ts := UIK.btn("", func(): pass)
	ts.text = "🔠  Text size: %s" % UIK.UI_SIZES[int(UIK.pref("size", 0))]
	ts.pressed.connect(func(): UIK.cycle_ui_size(get_tree()); ts.text = "🔠  Text size: %s" % UIK.UI_SIZES[int(UIK.pref("size", 0))])
	add_child(ts); UIK.pin(ts, Control.PRESET_TOP_RIGHT, Vector2(-16, 14))
	var foot := UIK.lbl("Characters: MakeHuman (CC0) · Models & skies: Poly Haven (CC0) · Mocap: CMU", "Small"); add_child(foot); UIK.pin(foot, Control.PRESET_BOTTOM_LEFT, Vector2(64, -8))
	UIK.tween_in(v, .96)

func _go() -> void:
	get_viewport().disable_3d = false; Engine.max_fps = _prev_fps
	Game.I.rig.input_enabled = true; Game.I.rig.pitch = deg_to_rad(48)
	hud.title_screen = null; queue_free()

func _new_game() -> void:
	_go()
	Game.I.mode = "cas"
	hud.open_cas({"mode": "new"})

## render setup for the static backdrop: the family home at dusk, the family chatting in the living room
func _bgshot() -> void:
	var args := {}
	for a in OS.get_cmdline_user_args(): var kv := a.split("=", true, 1); args[kv[0]] = kv[1] if kv.size() > 1 else "1"
	var home = G.S.lots[1]
	G.S.lotId = home.id; G.S.speed = 0; G.S.activeHH = home.ownerHH
	var spots := [[6.5, 8.5, "talk"], [7.6, 8.9, "talk2"], [5.2, 9.4, "idle2"], [8.8, 7.4, "wave"], [9.5, 9.2, "idle"]]
	var i := 0
	for sm in G.S.sims:
		if sm.hh != home.ownerHH or sm.age == "baby": continue
		var sp: Array = spots[i % spots.size()]; i += 1
		sm.lotId = home.id; sm.offlot = false; sm.x = sp[0]; sm.y = sp[1]; sm.anim = sp[2]; sm.cur = null; sm.queue = []
		sm.face = atan2(7.0 - sm.x, 8.6 - sm.y)
	Game.I.world.build_lot(home); Game.I.world.set_time(G.S.t, true)
	var rig := Game.I.rig; rig.bounds = Rect2(-100, -100, 200, 200)
	rig.yaw = deg_to_rad(float(args.get("yaw", "25"))); rig.pitch = deg_to_rad(float(args.get("pitch", "30"))); rig.dist = float(args.get("dist", "17"))
	var right := Vector3(cos(rig.yaw), 0, -sin(rig.yaw))
	rig.target = Vector3(home.w / 2.0, 0, home.h / 2.0) - right * float(args.get("shift", "6")); rig._smooth_t = rig.target
	Game.I.world.set_quality(2); hud.visible = false
	set_process(true)

func _process(_dt: float) -> void:
	# bgshot only: keep the wall cutaway matched to the camera
	Game.I.world.update_cutaway()
