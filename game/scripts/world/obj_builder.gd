class_name ObjBuilder
extends RefCounted
## Builds 3D nodes for lot objects: Poly Haven models fitted to the footprint, hero procedural models
## (appliances, plumbing, beds, lamps, cars...), or the legacy part lists with rounded geometry + PBR materials.

static var _rbox := {}
static var _mats := {}
static var _models := {}
static var _heroes := {}

static func load_model(name: String) -> PackedScene:
	if not _models.has(name):
		var p := "res://assets/props/%s/%s.glb" % [name, name]
		if not ResourceLoader.exists(p): p = "res://assets/props/%s.glb" % name
		_models[name] = load(p) if ResourceLoader.exists(p) else null
	return _models[name]

static func heroes() -> Dictionary:
	if _heroes.is_empty():
		_heroes = {"fridge": hero_fridge, "counter": hero_counter, "counter_sink": hero_counter_sink, "toilet": hero_toilet, "shower": hero_shower, "bathtub": hero_bathtub, "sink_bath": hero_sink_bath, "bed_double": hero_bed_double, "bed_single": hero_bed_single, "bed_kid": hero_bed_kid, "lamp_floor": hero_lamp_floor, "lamp_table": hero_lamp_table, "tv": hero_tv, "tv_big": hero_tv_big, "computer": hero_computer, "tree": hero_tree, "pine": hero_pine, "bush": hero_bush, "flowers": hero_flowers, "car_compact": hero_car_compact, "car_sedan": hero_car_sedan, "car_suv": hero_car_suv, "car_pickup": hero_car_pickup, "car_sports": hero_car_sports, "car_lux": hero_car_lux, "dirty": hero_dirty, "puddle": hero_puddle}
	return _heroes

# ---------- geometry ----------
static func rbox(size: Vector3, r: float, seg := 3) -> ArrayMesh:
	r = minf(r, minf(size.x, minf(size.y, size.z)) * .5 - .0005)
	var key := "%s|%.4f|%d" % [size, r, seg]
	if _rbox.has(key): return _rbox[key]
	var st := SurfaceTool.new(); st.begin(Mesh.PRIMITIVE_TRIANGLES)
	var h := size / 2.0; var inner := h - Vector3.ONE * r
	var n := seg * 2 + 1
	var faces := [[Vector3.RIGHT, Vector3.UP, Vector3.BACK], [Vector3.LEFT, Vector3.UP, Vector3.FORWARD], [Vector3.UP, Vector3.BACK, Vector3.RIGHT], [Vector3.DOWN, Vector3.FORWARD, Vector3.RIGHT], [Vector3.BACK, Vector3.UP, Vector3.LEFT], [Vector3.FORWARD, Vector3.UP, Vector3.RIGHT]]
	for f in faces:
		var nrm: Vector3 = f[0]; var up: Vector3 = f[1]; var rt: Vector3 = f[2]
		var grid := []
		for j in n + 1:
			var row := []
			for i in n + 1:
				var u := float(i) / n * 2.0 - 1.0; var v := float(j) / n * 2.0 - 1.0
				var p := nrm * h + rt * u * h + up * v * h
				var c := Vector3(clampf(p.x, -inner.x, inner.x), clampf(p.y, -inner.y, inner.y), clampf(p.z, -inner.z, inner.z))
				var d := (p - c); var q := c + (d.normalized() * r if d.length() > 1e-6 else nrm * r)
				row.append([q, (q - c).normalized() if d.length() > 1e-6 else nrm])
			grid.append(row)
		for j in n:
			for i in n:
				var quad := [grid[j][i], grid[j][i + 1], grid[j + 1][i + 1], grid[j + 1][i]]
				for k in [0, 2, 1, 0, 3, 2]:
					var vv: Array = quad[k]; st.set_normal(vv[1]); st.set_uv(Vector2(vv[0].dot(rt), vv[0].dot(up))); st.add_vertex(vv[0])
	st.generate_tangents()
	var m := st.commit(); _rbox[key] = m; return m

static func mat(kind: String, color = null) -> Material:
	var key := "%s|%s" % [kind, color]
	if _mats.has(key): return _mats[key]
	var m := StandardMaterial3D.new(); m.uv1_triplanar = true; m.uv1_world_triplanar = false
	var tex := ""
	match kind:
		"wood": tex = "wood_floor"; m.roughness = .55; m.uv1_scale = Vector3.ONE * 1.2
		"darkwood": tex = "dark_wooden_planks"; m.roughness = .55; m.uv1_scale = Vector3.ONE * 1.2
		"granite": tex = "granite_tile"; m.roughness = .25; m.uv1_scale = Vector3.ONE * 1.5
		"marble": tex = "marble_01"; m.roughness = .15
		"fabric": tex = "rough_linen"; m.roughness = .95; m.uv1_scale = Vector3.ONE * 3
		"velvet": tex = "velour_velvet"; m.roughness = .9; m.uv1_scale = Vector3.ONE * 3
		"leather": tex = "brown_leather"; m.roughness = .45; m.uv1_scale = Vector3.ONE * 2
		"knit": tex = "knitted_fleece"; m.roughness = .95; m.uv1_scale = Vector3.ONE * 3
		"cotton": tex = "cotton_jersey"; m.roughness = .9; m.uv1_scale = Vector3.ONE * 3
		"waffle": tex = "waffle_pique_cotton"; m.roughness = .9; m.uv1_scale = Vector3.ONE * 3
		"metal": m.metallic = 1.0; m.roughness = .3; m.albedo_color = Color(.78, .78, .8)
		"chrome": m.metallic = 1.0; m.roughness = .08; m.albedo_color = Color(.9, .9, .92)
		"brushed": tex = "metal_plate"; m.metallic = .9; m.roughness = .35; m.albedo_color = Color(.85, .85, .86)
		"ceramic": m.roughness = .06; m.albedo_color = Color(.96, .96, .95); m.clearcoat_enabled = true; m.clearcoat = .8
		"plastic": m.roughness = .35
		"glass": m.albedo_color = Color(.8, .9, .95, .2); m.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA; m.roughness = .02; m.metallic_specular = 1.0; m.cull_mode = BaseMaterial3D.CULL_DISABLED
		"screen_off": m.albedo_color = Color(.02, .02, .025); m.roughness = .08; m.metallic = .2
		"screen_on": m.albedo_color = Color(.1, .15, .2); m.emission_enabled = true; m.emission = Color(.45, .7, 1.0); m.emission_energy_multiplier = 1.6; m.roughness = .1
		"emissive": m.emission_enabled = true; m.emission = Color(1, .85, .6); m.emission_energy_multiplier = 3.0; m.albedo_color = Color(1, .95, .85)
		"leaf": tex = "leafy_grass"; m.roughness = .8
		"bark": tex = "bark_brown_02"; m.roughness = .9
		"rubber": m.albedo_color = Color(.05, .05, .05); m.roughness = .9
		"paint": m.roughness = .35; m.clearcoat_enabled = true; m.clearcoat = 1.0; m.clearcoat_roughness = .05; m.metallic = .35
		_: m.roughness = .6
	if tex != "":
		m.albedo_texture = load("res://assets/tex/%s_diff.jpg" % tex)
		var np := "res://assets/tex/%s_nor.jpg" % tex
		if ResourceLoader.exists(np): m.normal_enabled = true; m.normal_texture = load(np)
	if color != null and kind != "glass": m.albedo_color = Color(color) if kind != "metal" else m.albedo_color
	m.texture_filter = BaseMaterial3D.TEXTURE_FILTER_LINEAR_WITH_MIPMAPS_ANISOTROPIC
	_mats[key] = m; return m

static func box(parent: Node3D, size: Vector3, pos: Vector3, m: Material, r := .02, rot := Vector3.ZERO) -> MeshInstance3D:
	var mi := MeshInstance3D.new(); mi.mesh = rbox(size, r) if r > 0.001 else _plain_box(size); mi.position = pos; mi.rotation = rot; mi.material_override = m; parent.add_child(mi); return mi
static func _plain_box(size: Vector3) -> Mesh:
	var b := BoxMesh.new(); b.size = size; return b
static func cyl(parent: Node3D, r1: float, r2: float, h: float, pos: Vector3, m: Material, rot := Vector3.ZERO, seg := 24) -> MeshInstance3D:
	var mi := MeshInstance3D.new(); var c := CylinderMesh.new(); c.top_radius = r1; c.bottom_radius = r2; c.height = h; c.radial_segments = seg; mi.mesh = c; mi.position = pos; mi.rotation = rot; mi.material_override = m; parent.add_child(mi); return mi
static func sph(parent: Node3D, r: float, pos: Vector3, m: Material, scl := Vector3.ONE) -> MeshInstance3D:
	var mi := MeshInstance3D.new(); var s := SphereMesh.new(); s.radius = r; s.height = r * 2; mi.mesh = s; mi.position = pos; mi.scale = scl; mi.material_override = m; parent.add_child(mi); return mi

# ---------- entry ----------
static func build(world, o: Dictionary, lot: Dictionary) -> Node3D:
	var d := Lots.obj_def(o); var root := Node3D.new(); root.set_meta("obj", o)
	var colors: Array = d.get("colors", [["#cccccc"]])
	var cc: Array = colors[int(o.get("v", 0)) % colors.size()] if colors.size() else ["#cccccc"]
	var done := false
	var hs := heroes()
	if hs.has(str(o.type)):
		hs[str(o.type)].call(root, d, o, cc); done = true
	if not done:
		var variants: Array = d.get("variants", [])
		var model_name = d.get("model")
		if variants.size(): model_name = variants[int(o.get("v", 0)) % variants.size()]
		if model_name and model_name != "proc":
			var ps: PackedScene = load_model(model_name)
			if ps: root.add_child(fit_model(world, ps, d, model_name)); done = true
	if not done: parts(root, d, o, cc)
	if d.get("food"):
		var lbl := Label3D.new(); lbl.text = str(o.get("state", {}).get("icon", "🍽️")); lbl.font_size = 64; lbl.pixel_size = .003; lbl.billboard = BaseMaterial3D.BILLBOARD_ENABLED; lbl.position.y = .12; root.add_child(lbl)
		plate_model(root, o)
	# shadows + pick collider
	for mi in root.find_children("*", "MeshInstance3D", true, false): mi.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_ON
	var body := StaticBody3D.new(); var cs := CollisionShape3D.new(); var bs := BoxShape3D.new()
	var hgt := 1.0 if not d.get("flat") else .1
	bs.size = Vector3(d.w * .95, hgt, d.d * .95); cs.shape = bs; cs.position.y = hgt / 2; body.add_child(cs); body.set_meta("obj", o); root.add_child(body)
	return root

static func fit_model(world, ps: PackedScene, d: Dictionary, name: String) -> Node3D:
	var inst: Node3D = ps.instantiate(); var holder := Node3D.new(); var inner := Node3D.new(); holder.add_child(inner); inner.add_child(inst)
	var opt: Dictionary = D.MODEL_OPTS.get(name, {})
	inner.rotation.y = int(opt.get("r", 0)) * PI / 2
	var box := _local_aabb(inst)
	var sx := box.size.x; var sz := box.size.z
	if int(opt.get("r", 0)) % 2: var t := sx; sx = sz; sz = t
	var k := 1.0
	if d.get("wall"): k = float(opt.get("s", 1))
	elif d.get("onSurface"): k = float(opt.get("s", 1))
	else:
		k = minf(d.w * .96 / maxf(sx, .01), d.d * .96 / maxf(sz, .01))
		if not opt.get("up"): k = minf(k, 1.1)
		if opt.has("s"): k = float(opt.s) if opt.get("up") else k * float(opt.s)
		if k * sx > d.w * 1.05 or k * sz > d.d * 1.05: k = minf(d.w * 1.02 / sx, d.d * 1.02 / sz)
	inst.scale = Vector3.ONE * k
	inst.position = Vector3(-box.get_center().x * k, -box.position.y * k, -box.get_center().z * k)
	if d.get("wall"):
		holder.position.y = float(opt.get("wallZ", 1.4)) - box.size.y * k / 2; holder.position.z = -.5 + box.size.z * k / 2 + .02
	if d.has("modelZ"): holder.position.y += float(d.modelZ)
	return holder

static func _local_aabb(n: Node3D) -> AABB:
	var box := AABB(); var first := true
	var stack := [[n, Transform3D.IDENTITY]]
	while stack.size():
		var e = stack.pop_back(); var node: Node = e[0]; var tr: Transform3D = e[1]
		if node is Node3D and node != n: tr = tr * node.transform
		if node is MeshInstance3D and node.mesh:
			var bb: AABB = tr * node.mesh.get_aabb()
			if first: box = bb; first = false
			else: box = box.merge(bb)
		for c in node.get_children(): stack.append([c, tr])
	return box

static func pm_for(c: String, d: Dictionary) -> Material:
	match c:
		"SCREEN": return mat("screen_off")
		"#9fd3ef", "#cfe8f5", "#a8c8d8", "#a8d8f0": return mat("glass")
		"#bfc5cc", "#c0c0c8", "#888", "#888888": return mat("brushed")
		"#a0703c", "#6b4423", "#d2a96f", "#9a6a3c", "#b08a50", "#a06040", "#c8a878": return mat("wood", c)
	if d.get("cat") == "seating" or d.get("cat") == "beds": return mat("fabric", c)
	return mat("plastic", c)

static func parts(root: Node3D, d: Dictionary, o: Dictionary, cc: Array) -> void:
	var w: float = d.w; var dd: float = d.d
	for p in d.get("parts", []):
		var t: String = p[0]
		var resolve := func(c): return cc[0] if c == "C" else ((cc[1] if cc.size() > 1 else cc[0]) if c == "C2" else c)
		match t:
			"b":
				var col = resolve.call(p[7]); var sz := Vector3(p[4], p[6], p[5])
				var m := pm_for(str(col), d)
				if str(col) == "SCREEN" and o.get("state", {}).get("on"): m = mat("screen_on")
				box(root, sz, Vector3(p[1] + p[4] / 2.0 - w / 2, p[3] + p[6] / 2.0, p[2] + p[5] / 2.0 - dd / 2), m, minf(.03, minf(sz.x, minf(sz.y, sz.z)) * .3))
			"c": cyl(root, p[4], p[4], maxf(.005, p[5]), Vector3(p[1] - w / 2, p[3] + p[5] / 2.0, p[2] - dd / 2), pm_for(str(resolve.call(p[6])), d))
			"s": sph(root, p[4], Vector3(p[1] - w / 2, p[3], p[2] - dd / 2), pm_for(str(resolve.call(p[5])), d))
			"d": cyl(root, p[4], p[4] * .85, .02, Vector3(p[1] - w / 2, p[3] + .01, p[2] - dd / 2), pm_for(str(resolve.call(p[5])), d))
			"e":
				var lbl := Label3D.new(); lbl.text = str(p[5]); lbl.font_size = 96; lbl.pixel_size = float(p[4]) / 96.0; lbl.position = Vector3(p[1] - w / 2, p[3] + p[4] / 2.0, p[2] - dd / 2); lbl.billboard = BaseMaterial3D.BILLBOARD_FIXED_Y; root.add_child(lbl)

static func plate_model(root: Node3D, _o) -> void:
	cyl(root, .13, .11, .02, Vector3(0, .01, 0), mat("ceramic"))

# ---------- hero models ----------
static func hero_fridge(r: Node3D, _d, _o, cc) -> void:
	var body := mat("paint", cc[0] if cc[0] != "#eeeeea" else "#e8e8e6")
	box(r, Vector3(.82, 1.85, .72), Vector3(0, .925, -.05), body, .04)
	box(r, Vector3(.8, .004, .02), Vector3(0, 1.25, .315), mat("rubber"), 0)
	for yy in [1.55, .75]: box(r, Vector3(.03, .4, .04), Vector3(.33, yy, .35), mat("chrome"), .01)
	box(r, Vector3(.78, .06, .7), Vector3(0, .03, -.05), mat("rubber"), .01)

static func _cabinet(r: Node3D, w: float, top_mat: Material, cc) -> void:
	var cab := mat("paint", cc[0] if cc.size() else "#f0ede6")
	box(r, Vector3(w * .96, .84, .58), Vector3(0, .46, -.02), cab, .01)
	box(r, Vector3(w * .96, .08, .54), Vector3(0, .04, -.05), mat("rubber"), 0)
	box(r, Vector3(w, .04, .64), Vector3(0, .9, 0), top_mat, .008)
	box(r, Vector3(w * .44, .66, .02), Vector3(-w * .23, .5, .27), cab, .006); box(r, Vector3(w * .44, .66, .02), Vector3(w * .23, .5, .27), cab, .006)
	for s in [-1, 1]: box(r, Vector3(.012, .12, .02), Vector3(s * .04, .68, .29), mat("chrome"), .004)
static func hero_counter(r: Node3D, _d, _o, cc) -> void: _cabinet(r, 1.0, mat("granite"), cc)
static func hero_counter_sink(r: Node3D, _d, _o, cc) -> void:
	_cabinet(r, 1.0, mat("granite"), cc)
	box(r, Vector3(.5, .02, .38), Vector3(0, .915, .02), mat("brushed"), .03)
	var fau := cyl(r, .015, .02, .32, Vector3(0, 1.06, -.2), mat("chrome")); cyl(r, .012, .012, .18, Vector3(0, 1.2, -.12), mat("chrome"), Vector3(PI / 2, 0, 0))

static func hero_toilet(r: Node3D, _d, _o, _cc) -> void:
	var c := mat("ceramic")
	box(r, Vector3(.36, .38, .18), Vector3(0, .62, -.36), c, .04)
	cyl(r, .16, .12, .38, Vector3(0, .19, -.08), c)
	var bowl := sph(r, .2, Vector3(0, .38, -.02), c, Vector3(1, .45, 1.25))
	box(r, Vector3(.38, .025, .46), Vector3(0, .43, -.02), mat("plastic", "#f4f4f2"), .05)
	box(r, Vector3(.06, .02, .02), Vector3(.12, .82, -.28), mat("chrome"), .005)

static func hero_shower(r: Node3D, _d, _o, _cc) -> void:
	box(r, Vector3(.96, .08, .96), Vector3(0, .04, 0), mat("ceramic"), .03)
	box(r, Vector3(.02, 2.0, .94), Vector3(.47, 1.06, 0), mat("glass"), 0); box(r, Vector3(.94, 2.0, .02), Vector3(0, 1.06, .47), mat("glass"), 0)
	cyl(r, .012, .012, 1.9, Vector3(-.44, 1.0, -.44), mat("chrome")); cyl(r, .1, .1, .015, Vector3(-.3, 2.0, -.3), mat("chrome"))
	box(r, Vector3(.94, 1.9, .02), Vector3(0, 1.05, -.47), mat("plastic", "#e8eef0"), 0)

static func hero_bathtub(r: Node3D, d, _o, _cc) -> void:
	var w: float = d.w; var c := mat("ceramic")
	box(r, Vector3(w * .96, .56, .82), Vector3(0, .28, 0), c, .08)
	box(r, Vector3(w * .86, .02, .66), Vector3(0, .52, 0), mat("plastic", "#cfe2ea"), .06)
	cyl(r, .015, .015, .2, Vector3(-w * .4, .66, -.3), mat("chrome"))

static func hero_sink_bath(r: Node3D, _d, _o, _cc) -> void:
	cyl(r, .07, .1, .8, Vector3(0, .4, -.15), mat("ceramic"))
	sph(r, .26, Vector3(0, .82, -.12), mat("ceramic"), Vector3(1, .32, .8))
	cyl(r, .012, .015, .16, Vector3(0, .96, -.32), mat("chrome"))

static func _bed(r: Node3D, w: float, dd: float, cc, kid := false) -> void:
	var frame := mat("darkwood" if not kid else "wood")
	box(r, Vector3(w * .96, .32, dd * .96), Vector3(0, .2, 0), frame, .02)
	box(r, Vector3(w * .96, 1.0, .07), Vector3(0, .55, -dd / 2 + .06), frame, .02)
	box(r, Vector3(w * .92, .2, dd * .9), Vector3(0, .44, .02), mat("cotton", "#f4f2ee"), .08)
	box(r, Vector3(w * .94, .1, dd * .66), Vector3(0, .58, dd * .14), mat("waffle", cc[0] if cc.size() else "#8aa0c8"), .05)
	var npil := 2 if w > 1.5 else 1
	for i in npil:
		var x := 0.0 if npil == 1 else (i - .5) * w * .46
		box(r, Vector3(w * .4 if npil == 2 else w * .7, .14, .32), Vector3(x, .62, -dd / 2 + .3), mat("cotton", "#fbfaf6"), .07)
static func hero_bed_double(r: Node3D, d, _o, cc) -> void: _bed(r, d.w, d.d, cc)
static func hero_bed_single(r: Node3D, d, _o, cc) -> void: _bed(r, d.w, d.d, cc)
static func hero_bed_kid(r: Node3D, d, _o, cc) -> void: _bed(r, d.w, d.d, cc, true)

static func hero_lamp_floor(r: Node3D, _d, o, _cc) -> void:
	cyl(r, .16, .18, .03, Vector3(0, .015, 0), mat("metal"))
	cyl(r, .012, .012, 1.45, Vector3(0, .74, 0), mat("brushed"))
	var on: bool = o.get("state", {}).get("on", true) != false
	cyl(r, .14, .22, .3, Vector3(0, 1.55, 0), mat("emissive") if on else mat("fabric", "#f0e6d0"))
static func hero_lamp_table(r: Node3D, _d, o, _cc) -> void:
	cyl(r, .07, .09, .25, Vector3(0, .125, 0), mat("ceramic"))
	var on: bool = o.get("state", {}).get("on", true) != false
	cyl(r, .1, .15, .2, Vector3(0, .35, 0), mat("emissive") if on else mat("fabric", "#f0e6d0"))

static func hero_tv(r: Node3D, _d, o, _cc) -> void:
	box(r, Vector3(.95, .45, .4), Vector3(0, .225, -.1), mat("darkwood"), .02)
	var on: bool = o.get("state", {}).get("on", false)
	box(r, Vector3(.92, .54, .04), Vector3(0, .8, -.15), mat("plastic", "#111214"), .01)
	box(r, Vector3(.88, .5, .005), Vector3(0, .8, -.127), mat("screen_on") if on else mat("screen_off"), 0)
	box(r, Vector3(.2, .03, .12), Vector3(0, .47, -.15), mat("plastic", "#111214"), .01)
static func hero_tv_big(r: Node3D, d, o, cc) -> void:
	var on: bool = o.get("state", {}).get("on", false)
	box(r, Vector3(1.6, .9, .05), Vector3(0, 1.4, -.4), mat("plastic", "#0c0c0e"), .01)
	box(r, Vector3(1.55, .86, .005), Vector3(0, 1.4, -.373), mat("screen_on") if on else mat("screen_off"), 0)
	box(r, Vector3(1.6, .5, .45), Vector3(0, .25, -.25), mat("darkwood"), .02)

static func hero_computer(r: Node3D, _d, o, _cc) -> void:
	box(r, Vector3(.96, .04, .6), Vector3(0, .74, -.1), mat("wood"), .01)
	for s in [-1, 1]: box(r, Vector3(.04, .72, .55), Vector3(s * .44, .36, -.1), mat("metal"), .01)
	var on: bool = o.get("state", {}).get("on", false)
	box(r, Vector3(.55, .33, .03), Vector3(0, 1.08, -.3), mat("plastic", "#141416"), .01)
	box(r, Vector3(.52, .3, .005), Vector3(0, 1.08, -.284), mat("screen_on") if on else mat("screen_off"), 0)
	cyl(r, .015, .015, .12, Vector3(0, .82, -.3), mat("metal")); box(r, Vector3(.42, .015, .14), Vector3(0, .765, .02), mat("plastic", "#e8e8e8"), .006)

static func hero_tree(r: Node3D, _d, o, _cc) -> void: _tree(r, o, ["island_tree_01", "island_tree_02", "island_tree_03"])
static func hero_pine(r: Node3D, _d, o, _cc) -> void: _tree(r, o, ["tree_small_02"], 5.0)
static func hero_bush(r: Node3D, _d, o, _cc) -> void: _tree(r, o, ["shrub_01", "shrub_02", "shrub_04", "shrub_03"], .9)
static func _tree(r: Node3D, o, names: Array, target_h := 6.0) -> void:
	var name: String = names[int(o.get("v", 0)) % names.size()]
	var p := "res://assets/props/%s/%s.glb" % [name, name]
	if not ResourceLoader.exists(p): p = "res://assets/props/%s.glb" % name
	if ResourceLoader.exists(p):
		var inst: Node3D = (load(p) as PackedScene).instantiate()
		var bb := _local_aabb(inst); var k := target_h / maxf(bb.size.y, .1) if target_h > 1.5 else minf(1.6 / maxf(bb.size.x, .1), 1.4)
		inst.scale = Vector3.ONE * k * (1.0 + (hash(o.id) % 20) / 100.0); inst.position = Vector3(-bb.get_center().x * k, -bb.position.y * k, -bb.get_center().z * k)
		inst.rotation.y = (hash(o.id) % 360) * PI / 180.0
		r.add_child(inst)
	else:
		cyl(r, .12, .18, 2.2, Vector3(0, 1.1, 0), mat("bark")); sph(r, 1.2, Vector3(0, 2.8, 0), mat("leaf"), Vector3(1, .85, 1))

static func hero_flowers(r: Node3D, _d, o, _cc) -> void:
	var names := ["flower_gazania", "flower_ursinia", "periwinkle_plant", "dandelion_01"]
	box(r, Vector3(.9, .12, .9), Vector3(0, .06, 0), mat("bark"), .04)
	for i in 5:
		var name: String = names[(int(o.get("id", 0)) + i) % names.size()]
		var p := "res://assets/props/%s/%s.glb" % [name, name]
		if ResourceLoader.exists(p):
			var inst: Node3D = (load(p) as PackedScene).instantiate(); var bb := _local_aabb(inst); var k := .35 / maxf(bb.size.y, .05)
			inst.scale = Vector3.ONE * k; inst.position = Vector3((i % 3 - 1) * .25, .1, (i / 3 - .5) * .3); r.add_child(inst)

static func _car(r: Node3D, d, cc, h := .55, cab := .45, pickup := false) -> void:
	var w: float = d.w; var L: float = d.d
	var paint := mat("paint", cc[0] if cc.size() else "#c03030")
	box(r, Vector3(w * .86, h, L * .92), Vector3(0, .25 + h / 2, 0), paint, .14)
	if not pickup: box(r, Vector3(w * .78, cab, L * .5), Vector3(0, .25 + h + cab / 2 - .02, -L * .04), paint, .12)
	else: box(r, Vector3(w * .78, cab, L * .3), Vector3(0, .25 + h + cab / 2 - .02, L * .12), paint, .1)
	var g := mat("glass")
	box(r, Vector3(w * .74, cab * .7, .02), Vector3(0, .25 + h + cab * .45, (-L * .04) + L * .25 if not pickup else L * .27), mat("screen_off"), 0)
	for s in [-1, 1]:
		for zz in [-L * .3, L * .3]:
			cyl(r, .34, .34, .24, Vector3(s * w * .42, .34, zz), mat("rubber"), Vector3(0, 0, PI / 2), 28)
			cyl(r, .2, .2, .25, Vector3(s * w * .43, .34, zz), mat("chrome"), Vector3(0, 0, PI / 2), 20)
	for s in [-1, 1]: box(r, Vector3(.18, .08, .03), Vector3(s * w * .3, .25 + h * .7, L * .46), mat("emissive"), .02)
static func hero_car_compact(r, d, _o, cc) -> void: _car(r, d, cc, .5, .45)
static func hero_car_sedan(r, d, _o, cc) -> void: _car(r, d, cc, .52, .42)
static func hero_car_suv(r, d, _o, cc) -> void: _car(r, d, cc, .7, .55)
static func hero_car_pickup(r, d, _o, cc) -> void: _car(r, d, cc, .62, .52, true)
static func hero_car_sports(r, d, _o, cc) -> void: _car(r, d, cc, .38, .32)
static func hero_car_lux(r, d, _o, cc) -> void: _car(r, d, cc, .55, .45)

static func hero_dirty(r: Node3D, _d, _o, _cc) -> void:
	cyl(r, .12, .1, .015, Vector3(0, .008, 0), mat("ceramic")); sph(r, .04, Vector3(.02, .02, .01), mat("plastic", "#8a5a30"), Vector3(1, .3, 1))
static func hero_puddle(r: Node3D, _d, _o, _cc) -> void:
	var m := StandardMaterial3D.new(); m.albedo_color = Color(.85, .82, .5, .6); m.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA; m.roughness = .02
	cyl(r, .35, .35, .004, Vector3(0, .005, 0), m)
