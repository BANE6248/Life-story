class_name CasScreen
extends Control
## Create-a-Sim: studio 3D preview + full customization (body, face, skin, eyes, hair, makeup, outfits per category with recolor,
## traits, aspiration, name). Modes: new (create household), edit (existing household), wardrobe (outfits only).

var hud: Hud
var opts := {}
var sims: Array = []          # working copies (dicts)
var cur := 0
var tab := "body"
var out_cat := "everyday"
var out_slot := "full"
var zoom := "body"
var yaw := 0.0
var svp: SubViewport
var cam: Camera3D
var avatar: Avatar
var stage: Node3D
var right: VBoxContainer
var left: VBoxContainer
var _dirty := false
var _rebuild_t := 0.0
var _drag := false
var _cam_pos := Vector3(0, 1.0, 3.6)
var _cam_look := Vector3(0, .95, 0)
const SLOTS := [["full", "👗", "Outfit"], ["top", "👚", "Top"], ["bottom", "👖", "Bottom"], ["shoes", "👠", "Shoes"], ["outer", "🧥", "Jacket"], ["hat", "👒", "Hat"], ["glasses", "🕶️", "Glasses"], ["ears", "💎", "Earrings"], ["neck", "📿", "Necklace"], ["socks", "🧦", "Socks"], ["under", "👙", "Under/Swim"], ["swim", "🩱", "Swimwear"]]
const AGES := [["child", "Child"], ["teen", "Teen"], ["ya", "Young Adult"], ["adult", "Adult"], ["elder", "Elder"]]
const FACE_N := {"headWide": "Head Width", "headLong": "Head Length", "headRound": "Head Round", "jaw": "Jaw", "chin": "Chin", "cheekbones": "Cheekbones", "cheeks": "Cheeks", "noseWide": "Nose Width", "noseLong": "Nose Length", "noseTip": "Nose Tip", "noseUp": "Nose Tilt", "lips": "Lip Fullness", "mouthWide": "Mouth Width", "eyesBig": "Eye Size", "eyeTilt": "Eye Tilt", "browHigh": "Brow Height", "earsBig": "Ear Size"}

func _ready() -> void:
	set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT); mouse_filter = Control.MOUSE_FILTER_STOP
	var bg := ColorRect.new(); bg.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT); add_child(bg)
	var sh := Shader.new(); sh.code = "shader_type canvas_item; void fragment(){ vec2 u=UV; vec3 a=vec3(1.0,.90,.93); vec3 b=vec3(.93,.88,1.0); float v=smoothstep(0.,1.,u.x*.6+u.y*.4); COLOR=vec4(mix(a,b,v)*(1.0-.12*length(u-vec2(.42,.45))),1.0);}"
	var sm := ShaderMaterial.new(); sm.shader = sh; bg.material = sm
	# 3D studio
	var svc := SubViewportContainer.new(); svc.stretch = true; svc.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT); svc.mouse_filter = Control.MOUSE_FILTER_PASS; add_child(svc)
	svp = SubViewport.new(); svp.size = Vector2i(get_viewport_rect().size); svp.transparent_bg = true; svp.own_world_3d = true; svp.msaa_3d = Viewport.MSAA_4X; svc.add_child(svp)
	if OS.has_feature("mobile"): svp.msaa_3d = Viewport.MSAA_2X; svp.scaling_3d_mode = Viewport.SCALING_3D_MODE_FSR; svp.scaling_3d_scale = .75
	var env := Environment.new(); env.background_mode = Environment.BG_CLEAR_COLOR; env.ambient_light_source = Environment.AMBIENT_SOURCE_COLOR; env.ambient_light_color = Color(1, .95, .96); env.ambient_light_energy = .5
	env.tonemap_mode = Environment.TONE_MAPPER_AGX
	for a in OS.get_cmdline_user_args():
		if a.begins_with("tm="): env.tonemap_mode = {"filmic": Environment.TONE_MAPPER_FILMIC, "aces": Environment.TONE_MAPPER_ACES, "linear": Environment.TONE_MAPPER_LINEAR}.get(a.substr(3), Environment.TONE_MAPPER_AGX)
	env.ssao_enabled = true; env.glow_enabled = true; env.glow_intensity = .15
	var hdr = load("res://assets/hdr/kloofendal_48d_partly_cloudy_puresky.hdr")
	if hdr: var sky := Sky.new(); var pm := PanoramaSkyMaterial.new(); pm.panorama = hdr; sky.sky_material = pm; env.sky = sky; env.reflected_light_source = Environment.REFLECTION_SOURCE_SKY; env.ambient_light_source = Environment.AMBIENT_SOURCE_SKY; env.ambient_light_energy = .8; env.ambient_light_sky_contribution = .35; env.ambient_light_color = Color(1, .95, .9)   # mostly warm-neutral fill: the blue sky turned blonde hair khaki
	var we := WorldEnvironment.new(); we.environment = env; svp.add_child(we)
	var key := DirectionalLight3D.new(); key.rotation_degrees = Vector3(-30, 35, 0); key.light_energy = 1.7; key.shadow_enabled = true; key.light_color = Color(1, .97, .94); svp.add_child(key)
	var fill := DirectionalLight3D.new(); fill.rotation_degrees = Vector3(-10, -50, 0); fill.light_energy = .55; fill.light_color = Color(.9, .92, 1); svp.add_child(fill)
	var rim := DirectionalLight3D.new(); rim.rotation_degrees = Vector3(-15, 170, 0); rim.light_energy = 1.4; rim.light_color = Color(1, .85, .92); svp.add_child(rim)
	stage = Node3D.new(); svp.add_child(stage)
	var ped := MeshInstance3D.new(); var cy := CylinderMesh.new(); cy.top_radius = .75; cy.bottom_radius = .8; cy.height = .08; cy.radial_segments = 64; ped.mesh = cy; ped.position.y = -.04
	var pmat := StandardMaterial3D.new(); pmat.albedo_color = Color("#fbeef3"); pmat.roughness = .25; pmat.clearcoat_enabled = true; ped.material_override = pmat; stage.add_child(ped)
	cam = Camera3D.new(); cam.fov = 30; svp.add_child(cam)
	avatar = Avatar.new(); stage.add_child(avatar)
	# panels
	left = UIK.vbox([], 8); var lp := UIK.panel(left); lp.custom_minimum_size = Vector2(190, 0); add_child(lp); UIK.pin(lp, Control.PRESET_TOP_LEFT, Vector2(14, 14))
	right = UIK.vbox([], 8); var rp := PanelContainer.new(); rp.add_child(right); rp.set_anchors_preset(Control.PRESET_RIGHT_WIDE); rp.offset_left = -RP_W; rp.grow_horizontal = Control.GROW_DIRECTION_BEGIN; rp.offset_right = -12; rp.offset_top = 12; rp.offset_bottom = -12; add_child(rp)
	var bottom := UIK.hbox([], 8)
	for c in [["🎲", "Random", _randomize], ["👤", "Face", func(): zoom = "face"], ["🧍", "Body", func(): zoom = "body"], ["⟲", "Turn", func(): yaw -= .6], ["⟳", "Turn", func(): yaw += .6]]:
		bottom.add_child(UIK.tile(c[0], c[1], c[2]))
	var db := UIK.btn("✔ Done", done, "Pri"); db.custom_minimum_size = Vector2(110, 66); db.add_theme_font_size_override("font_size", 20); bottom.add_child(db)
	add_child(bottom); UIK.pin(bottom, Control.PRESET_BOTTOM_LEFT, Vector2(14, -12))
	# data
	if opts.get("mode") == "new":
		var a := Sim.make_sim({"gender": "f", "age": "ya"}); G.S.sims.erase(a); G.sim_map.erase(int(a.id))
		sims = [a]
	else:
		var h = G.hh_by_id(G.S.activeHH)
		for id in h.members:
			var s = G.sim_by_id(id)
			if s and not s.get("dead") and s.age != "baby": sims.append(s)
		var sel = G.sim_by_id(opts.get("simId"))
		cur = maxi(0, sims.find(sel))
		if opts.get("mode") == "wardrobe": tab = "outfit"
	_render_left(); _render_right(); _rebuild()

const RP_W := 500.0   # right (editor) panel width in UI units

func s() -> Dictionary: return sims[cur]

# ---------------------------------------------------------------- 3D
func _rebuild() -> void:
	var sm: Dictionary = s()
	var look: Dictionary = sm.look.duplicate(true); look.fat = sm.look.get("fat", sm.get("fat", 40)); look.muscle = sm.look.get("muscle", sm.get("muscle", 30))
	var oc: Dictionary = sm.outfits.get(out_cat, {})
	avatar.build(look, sm.age, Looks.layers(look, oc, sm.age))
	if avatar.anim and avatar.anim.has_animation("idle"): avatar.anim.play("idle")
	_dirty = false
	if _busy: _busy.visible = false

var _busy: Control

func mark() -> void:
	_dirty = true; _rebuild_t = .12
	if _busy == null:
		_busy = UIK.chip("⏳ Updating…", Color(1, 1, 1, .92)); _busy.mouse_filter = Control.MOUSE_FILTER_IGNORE
		add_child(_busy); UIK.pin(_busy, Control.PRESET_CENTER_TOP, Vector2(-(RP_W + 12) / 2.0, 16))
	_busy.visible = true

func _process(dt: float) -> void:
	if _dirty:
		_rebuild_t -= dt
		if _rebuild_t <= 0: _rebuild()
	stage.rotation.y = lerp_angle(stage.rotation.y, yaw, clampf(dt * 8, 0, 1))
	var h := 1.0
	if avatar.skel: h = avatar.head_position().y
	var vs := get_viewport_rect().size
	var shift := (RP_W + 12.0) / vs.x * .5   # keep the avatar centred in the free space left of the right panel
	var tp: Vector3; var tl: Vector3
	if zoom == "face": tp = Vector3(0, h - .03, .95); tl = Vector3(0, h - .04, 0)
	else: tp = Vector3(0, h * .55, h * 2.25 + .6); tl = Vector3(0, h * .52, 0)
	var right_v := Vector3(1, 0, 0) * (tp.z * tan(deg_to_rad(cam.fov * .5)) * vs.x / vs.y * shift * 2.0)
	_cam_pos = _cam_pos.lerp(tp + right_v, clampf(dt * 6, 0, 1)); _cam_look = _cam_look.lerp(tl + right_v, clampf(dt * 6, 0, 1))
	cam.position = _cam_pos; cam.look_at(_cam_look)
	# idle blink
	if avatar.skel: avatar.set_expression("blink", 1.0 if fmod(Time.get_ticks_msec() / 1000.0, 3.7) < .12 else 0.0)

func _gui_input(e: InputEvent) -> void:
	if e is InputEventScreenDrag or (e is InputEventMouseMotion and e.button_mask & MOUSE_BUTTON_MASK_LEFT):
		yaw += e.relative.x * .01
	elif e is InputEventMagnifyGesture: zoom = "face" if e.factor > 1 else "body"
	elif e is InputEventMouseButton and e.pressed:
		if e.button_index == MOUSE_BUTTON_WHEEL_UP: zoom = "face"
		elif e.button_index == MOUSE_BUTTON_WHEEL_DOWN: zoom = "body"

# ---------------------------------------------------------------- left: household
func _render_left() -> void:
	UIK.clear(left)
	left.add_child(UIK.lbl("Household" if opts.get("mode") != "wardrobe" else "Wardrobe", "Title", 22))
	for i in sims.size():
		var sm = sims[i]
		var tr := TextureRect.new(); tr.custom_minimum_size = Vector2(44, 44); tr.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
		hud.portraits.portrait(sm, tr)
		var b := UIK.btn("%s" % sm.first, func(): cur = i; _render_left(); _render_right(); _rebuild(), "Sel" if i == cur else "")
		b.custom_minimum_size = Vector2(120, 48)
		left.add_child(UIK.hbox([hud._circle(tr), b], 6))
	if opts.get("mode") == "new" and sims.size() < 6:
		left.add_child(UIK.btn("➕ Add Sim", func():
			var a := Sim.make_sim({"gender": "f" if randf() < .6 else "m", "age": "ya", "last": sims[0].last}); G.S.sims.erase(a); G.sim_map.erase(int(a.id))
			sims.append(a); cur = sims.size() - 1; _render_left(); _render_right(); _rebuild()))
		if sims.size() > 1: left.add_child(UIK.btn("🗑 Remove", func(): sims.remove_at(cur); cur = 0; _render_left(); _render_right(); _rebuild()))

# ---------------------------------------------------------------- right: editor
func _render_right() -> void:
	UIK.clear(right)
	var tabs := HFlowContainer.new()
	var tl := [["body", "🧍 Body"], ["face", "🙂 Face"], ["skin", "🎨 Skin"], ["hair", "💇 Hair"], ["makeup", "💄 Makeup"], ["outfit", "👗 Outfits"], ["traits", "✨ Persona"]]
	if opts.get("mode") == "wardrobe": tl = [["outfit", "👗 Outfits"], ["hair", "💇 Hair"], ["makeup", "💄 Makeup"]]
	for t in tl: tabs.add_child(UIK.btn(t[1], func(): tab = t[0]; _render_right(), "Sel" if tab == t[0] else ""))
	right.add_child(tabs)
	var body := UIK.vbox([], 8); body.custom_minimum_size.x = RP_W - 60
	var sc := UIK.scroll(body, false, true); sc.size_flags_vertical = Control.SIZE_EXPAND_FILL; right.add_child(sc)
	var sm: Dictionary = s(); var L: Dictionary = sm.look
	match tab:
		"body":
			var nm := UIK.hbox([_line(sm.first, func(t): sm.first = t; _render_left()), _line(sm.last, func(t): sm.last = t)])
			body.add_child(UIK.lbl("Name", "Bold")); body.add_child(nm)
			body.add_child(_choices("Gender", [["f", "♀ Female"], ["m", "♂ Male"]], sm.gender, func(v):
				sm.gender = v; L.gender = v; sm.outfits = Looks.random_outfits(v, sm.age)
				var hl := Looks.items("hair", "", v); if hl.size(): L.hair.style = G.choice(hl).id
				mark(); _render_right()))
			if opts.get("mode") == "new": body.add_child(_choices("Age", AGES, sm.age, func(v): sm.age = v; mark(); _render_right()))
			body.add_child(_slider("Weight", L.get("fat", 40), 0, 100, func(v): L.fat = v; sm.fat = v; mark()))
			body.add_child(_slider("Muscle", L.get("muscle", 30), 0, 100, func(v): L.muscle = v; sm.muscle = v; mark()))
			body.add_child(_slider("Height", L.get("height", 1.0), .92, 1.08, func(v): L.height = v; mark()))
			if sm.gender == "f": body.add_child(_slider("Bust", L.get("bust", 1.0), .6, 1.6, func(v): L.bust = v; mark()))
			body.add_child(_slider("Hips", L.get("hips", 1.0), .8, 1.3, func(v): L.hips = v; mark()))
			body.add_child(_slider("Butt", L.get("butt", L.get("hips", 1.0)), .75, 1.4, func(v): L.butt = v; mark()))
			body.add_child(_slider("Shoulders", L.get("shoulders", 1.0), .85, 1.15, func(v): L.shoulders = v; mark()))
		"face":
			body.add_child(_choices("Heritage", [["", "Mixed"], ["african", "African"], ["asian", "Asian"], ["caucasian", "European"]], L.get("ethnic", ""), func(v): L.ethnic = v; mark(); _render_right()))
			if not L.has("face"): L.face = {}
			for k in Looks.FACE_KEYS: body.add_child(_slider(FACE_N.get(k, k), L.face.get(k, 0.0), -1, 1, func(v): L.face[k] = v; mark()))
			body.add_child(UIK.btn("🎲 Random Face", func():
				for k in Looks.FACE_KEYS: L.face[k] = snappedf(randfn(0, .3), .01)
				mark(); _render_right()))
		"skin":
			body.add_child(_swatches("Skin Tone", Looks.SKINS, L.get("skin", ""), func(c): L.skin = c; mark(); _render_right()))
			body.add_child(_choices("Eyes", Looks.EYES.map(func(e): return [e, e.capitalize()]), L.get("eye", "brown"), func(v): L.eye = v; mark(); _render_right()))
			body.add_child(_choices("Freckles", [[false, "None"], [true, "Freckles"]], L.get("freckles", false), func(v): L.freckles = v; mark(); _render_right()))
			body.add_child(_choices("Brows", range(1, 13).map(func(i): return ["eyebrow%03d" % i, str(i)]), L.get("brows", "eyebrow001"), func(v): L.brows = v; mark(); _render_right()))
		"hair":
			var cur_h: String = L.hair.get("style", "")
			body.add_child(_swatches("Hair Color", Looks.HAIR_COLS + Looks.HAIR_FUN, L.hair.get("c1", ""), func(c): L.hair.c1 = c; mark(); _render_right()))
			body.add_child(_choices("Ombré", [[false, "Off"], [true, "On"]], L.hair.get("ombre", false), func(v): _set_ombre(L, v)))
			if L.hair.get("ombre"): body.add_child(_swatches("Tip Color", Looks.HAIR_COLS + Looks.HAIR_FUN, L.hair.get("c2", ""), func(c): L.hair.c2 = c; mark(); _render_right()))
			body.add_child(UIK.lbl("Hairstyle", "Bold"))
			body.add_child(_item_grid(Looks.items("hair", "", sm.gender) + Looks.items("hair", "", "m" if sm.gender == "f" else "f").filter(func(x): return x.g == "u"), cur_h, func(id): L.hair.style = id; mark(); _render_right()))
		"makeup":
			body.add_child(_swatches("Lipstick", ["none"] + Looks.LIPS + ["#ff5a8a", "#e0306a", "#ff9aa8", "#7a2050"], L.get("lip", "none"), func(c): _set_opt(L, "lip", c)))
			body.add_child(_slider("Lip Intensity", L.get("lipAmt", .6), 0, 1, func(v): L.lipAmt = v; mark()))
			body.add_child(_choices("Gloss", [[false, "Matte"], [true, "Glossy"]], L.get("gloss", false), func(v): L.gloss = v; mark(); _render_right()))
			body.add_child(_swatches("Eyeshadow", ["none"] + Looks.SHADOWS + ["#c060a0", "#d4a040", "#4080c0"], L.get("shadow", "none"), func(c): _set_opt(L, "shadow", c)))
			body.add_child(_slider("Shadow Intensity", L.get("shadowAmt", .5), 0, 1, func(v): L.shadowAmt = v; mark()))
			body.add_child(_swatches("Blush", ["none"] + Looks.BLUSH, L.get("blush", "none"), func(c): _set_opt(L, "blush", c)))
			body.add_child(_slider("Blush Intensity", L.get("blushAmt", .4), 0, 1, func(v): L.blushAmt = v; mark()))
			body.add_child(_slider("Eyeliner", L.get("liner", 0.0), 0, 1, func(v): L.liner = v; mark()))
		"outfit":
			var ct := HFlowContainer.new()
			for c in D.OUTFIT_CATS: ct.add_child(UIK.btn("%s %s" % [c[1], c[2]], func(): out_cat = c[0]; _render_right(); _rebuild(), "Sel" if out_cat == c[0] else ""))
			body.add_child(ct)
			var oc: Dictionary = sm.outfits.get(out_cat, {})
			if not sm.outfits.has(out_cat): sm.outfits[out_cat] = oc
			var st := HFlowContainer.new()
			for sl in SLOTS:
				if Looks.items(sl[0], "", sm.gender, sm.age).is_empty(): continue
				st.add_child(UIK.btn("%s %s%s" % [sl[1], sl[2], " •" if oc.has(sl[0]) else ""], func(): out_slot = sl[0]; _render_right(), "Sel" if out_slot == sl[0] else ""))
			body.add_child(st)
			var sel = oc.get(out_slot, {})
			var cat_filter := out_cat if out_slot in ["full", "top", "bottom", "shoes"] else ""
			var lst := Looks.items(out_slot, cat_filter, sm.gender, sm.age)
			if lst.size() < 6: lst = Looks.items(out_slot, "", sm.gender, sm.age)
			var hdr := UIK.hbox([UIK.lbl("Choose %s" % out_slot.capitalize(), "Bold")])
			if out_slot != "shoes": hdr.add_child(UIK.btn("✕ None", func(): oc.erase(out_slot); mark(); _render_right()))
			body.add_child(hdr)
			body.add_child(_item_grid(lst, sel.get("id", "") if sel is Dictionary else "", func(id):
				oc[out_slot] = {"id": id}
				if out_slot == "full": oc.erase("top"); oc.erase("bottom")
				elif out_slot in ["top", "bottom"]: oc.erase("full")
				mark(); _render_right()))
			if oc.has(out_slot):
				var it: Dictionary = oc[out_slot]
				body.add_child(_slider("Color Shift", it.get("hue", 0.0), -.5, .5, func(v): it.hue = v; mark()))
				body.add_child(_slider("Saturation", it.get("sat", 1.0), 0, 2, func(v): it.sat = v; mark()))
				body.add_child(_slider("Brightness", it.get("val", 1.0), .4, 1.6, func(v): it.val = v; mark()))
				body.add_child(_swatches("Tint", ["none", "#ffffff", "#111111", "#ff6fa8", "#e03040", "#ff9a40", "#f0d060", "#60c080", "#40a0e0", "#7050d0", "#c8a8e8", "#f5e6d0", "#8a5a3a"], it.get("tint", "none"), func(c): _set_opt(it, "tint", c)))
		"traits":
			var max_t := 1 if sm.age == "child" else (2 if sm.age == "teen" else 3)
			body.add_child(UIK.lbl("Traits (%d/%d)" % [sm.traits.size(), max_t], "Bold"))
			var f := HFlowContainer.new()
			for k in D.TRAITS:
				var t: Dictionary = D.TRAITS[k]
				var b := UIK.btn("%s %s" % [t.i, t.n], func():
					if sm.traits.has(k): sm.traits.erase(k)
					elif sm.traits.size() < max_t: sm.traits.append(k)
					_render_right(), "Sel" if sm.traits.has(k) else "")
				b.tooltip_text = t.get("d", ""); f.add_child(b)
			body.add_child(f)
			body.add_child(UIK.lbl("Aspiration", "Bold"))
			f = HFlowContainer.new()
			for k in D.ASP: f.add_child(UIK.btn("%s %s" % [D.ASP[k].i, D.ASP[k].n], func(): sm.asp = k; sm.aspMs = 0; _render_right(), "Sel" if sm.asp == k else ""))
			body.add_child(f)

func _set_opt(d: Dictionary, k: String, c) -> void:
	if str(c) == "none": d.erase(k)
	else: d[k] = c
	mark(); _render_right()

func _set_ombre(L: Dictionary, v) -> void:
	L.hair.ombre = v
	if v and not L.hair.has("c2"): L.hair.c2 = "#e0c080"
	mark(); _render_right()

func _line(v: String, cb: Callable) -> LineEdit:
	var le := LineEdit.new(); le.text = v; le.custom_minimum_size.x = 200; le.text_changed.connect(cb); return le

func _slider(name: String, v: float, a: float, b: float, cb: Callable) -> Control:
	var sl := HSlider.new(); sl.min_value = a; sl.max_value = b; sl.step = (b - a) / 200.0; sl.value = v; sl.custom_minimum_size = Vector2(200, 36); sl.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	sl.value_changed.connect(func(x): cb.call(snappedf(x, .005)))
	var l := UIK.lbl(name); l.custom_minimum_size.x = 120
	return UIK.hbox([l, sl])

func _choices(name: String, items: Array, cur_v, cb: Callable) -> Control:
	var f := HFlowContainer.new()
	for it in items: f.add_child(UIK.btn(str(it[1]), func(): cb.call(it[0]), "Sel" if it[0] == cur_v else ""))
	return UIK.vbox([UIK.lbl(name, "Bold"), f], 4)

func _swatches(name: String, cols: Array, cur_c, cb: Callable) -> Control:
	var f := HFlowContainer.new(); f.add_theme_constant_override("h_separation", 6); f.add_theme_constant_override("v_separation", 6)
	for c in cols:
		var b := Button.new(); b.custom_minimum_size = Vector2(44, 44); b.focus_mode = Control.FOCUS_NONE
		var sel: bool = str(c) == str(cur_c)
		if c == "none": b.text = "∅"; b.add_theme_stylebox_override("normal", UIK.sbox(Color.WHITE, 20, UIK.ACCENT if sel else Color(.85, .8, .82), 3 if sel else 1))
		else:
			var sb := UIK.sbox(Color(c), 20, UIK.ACCENT if sel else Color(1, 1, 1, .9), 4 if sel else 2)
			b.add_theme_stylebox_override("normal", sb); b.add_theme_stylebox_override("hover", sb); b.add_theme_stylebox_override("pressed", sb)
		b.pressed.connect(func(): Sfx.play("click"); cb.call(c))
		f.add_child(b)
	return UIK.vbox([UIK.lbl(name, "Bold"), f], 4)

func _item_grid(items: Array, cur_id: String, cb: Callable) -> Control:
	var g := GridContainer.new(); g.columns = 4; g.add_theme_constant_override("h_separation", 6); g.add_theme_constant_override("v_separation", 6)
	for it in items:
		var b := Button.new(); b.custom_minimum_size = Vector2(98, 98); b.focus_mode = Control.FOCUS_NONE; b.tooltip_text = str(it.get("name", it.id))
		var sel: bool = it.id == cur_id
		var sb := UIK.sbox(Color(1, 1, 1, .95), 14, UIK.ACCENT if sel else Color(.93, .86, .9), 3 if sel else 1); sb.content_margin_left = 4; sb.content_margin_right = 4; sb.content_margin_top = 4; sb.content_margin_bottom = 4
		b.add_theme_stylebox_override("normal", sb); b.add_theme_stylebox_override("hover", sb); b.add_theme_stylebox_override("pressed", sb)
		var tp := "res://assets/wear/%s" % it.get("thumb", "")
		if ResourceLoader.exists(tp): b.icon = load(tp); b.expand_icon = true; b.icon_alignment = HORIZONTAL_ALIGNMENT_CENTER
		else: b.text = str(it.id).left(10)
		b.pressed.connect(func(): Sfx.play("click"); cb.call(it.id))
		g.add_child(b)
	return g

# ---------------------------------------------------------------- actions
func _randomize() -> void:
	var sm: Dictionary = s()
	sm.look = Looks.random_look(sm.gender, sm.age); sm.look.gender = sm.gender
	sm.outfits = Looks.random_outfits(sm.gender, sm.age)
	sm.fat = sm.look.fat; sm.muscle = sm.look.muscle
	_render_right(); _rebuild(); _render_left()

func done() -> void:
	if opts.get("mode") == "new":
		for sm in sims:
			sm.look.gender = sm.gender
			if sm.age in ["child", "teen"]: sm.school = {"perf": 0, "hw": 0}
		hud.prompt("Household Name", sims[0].last, func(name):
			var homes: Array = G.S.lots.filter(func(l): return l.type == "home" and l.get("forSale"))
			var h := Life.create_player_household(sims, name if name != "" else sims[0].last)
			for i in sims.size():
				for j in range(i + 1, sims.size()): G.rel(sims[i].id, sims[j].id).merge({"met": true, "f": 60}, true)
			G.S.selId = sims[0].id
			_close()
			Phone.choose_lot(hud, false))
	else:
		Sfx.play("good"); _close()

func _close() -> void:
	queue_free(); hud.cas_closed()
