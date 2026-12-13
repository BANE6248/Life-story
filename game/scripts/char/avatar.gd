class_name Avatar
extends Node3D
## A fully dressed, morphable, animated human built from the MakeHuman-based body,
## fitted clothing/hair proxies, and per-sim materials (skin tone, makeup, eyes).

signal built

var group := "adult"
var data: BodyData
var skel: Skeleton3D
var body_mi: MeshInstance3D
var morph_meshes: Array[MeshInstance3D] = []
var weights := {}            # morph name -> value
var shaped := PackedVector3Array()
var joint_h := PackedVector3Array()
var skin_new: Skin
var skin_rigid: Skin
var proxies := {}            # slot -> MeshInstance3D
var look := {}
var outfit := {}
var age := "adult"
var skin_mat: ShaderMaterial
var mask_img: Image
var mask_tex: ImageTexture
var expr := {}               # live expression morphs
var head_scale := 1.0
var anim: AnimationPlayer
var pelvis_h := 0.93

const EXPR_NAMES = ["blink", "blinkL", "blinkR", "smile", "frown", "open", "pucker", "browsUp", "browsDown", "browsSad", "squint", "sneer", "wide", "lipsPart", "mouthStretch"]

static func group_for_age(a: String) -> String:
	if a == "baby": return "baby"
	if a == "child" or a == "toddler": return "child"
	return "adult"

func build(p_look: Dictionary, p_age: String, p_outfit: Dictionary) -> void:
	look = p_look; age = p_age; outfit = p_outfit
	var g := group_for_age(age)
	if g != group or data == null or skel == null:
		group = g; data = BodyData.get_group(group)
		for c in get_children(): c.queue_free()
		var inst := data.scene.instantiate(); add_child(inst)
		skel = inst.find_children("*", "Skeleton3D", true, false)[0]
		skel.name = "Skeleton3D"
		anim = AnimationPlayer.new(); anim.name = "Anim"; skel.get_parent().add_child(anim); anim.root_node = anim.get_path_to(skel.get_parent())
		anim.add_animation_library("", CharAssets.anim_library())
		morph_meshes.clear(); body_mi = null
		for m in inst.find_children("*", "MeshInstance3D", true, false):
			morph_meshes.append(m)
			if m.name == "Body": body_mi = m
	weights = compute_morphs(look, age)
	apply_shape()
	apply_skin_material()
	dress(outfit)
	built.emit()

## translate look sliders into morph weights
func compute_morphs(L: Dictionary, a: String) -> Dictionary:
	var w := {}
	var male: bool = L.get("gender", "f") == "m"
	if male: w["male"] = 1.0
	var sfx := "_m" if male else ""
	var fat := (float(L.get("fat", 40)) - 40.0) / 60.0
	if fat > 0: w["fat" + sfx] = fat
	else: w["thin" + sfx] = -fat * 1.4
	var mus := (float(L.get("muscle", 30)) - 30.0) / 70.0
	if mus > 0: w["muscle" + sfx] = mus
	else: w["lean" + sfx] = -mus
	if not male and group == "adult":
		var bust := float(L.get("bust", 1.0)) - 1.0
		if bust > 0: w["bust"] = bust * 1.6
		else: w["bustSmall"] = -bust * 2.0
		w["firm"] = 0.35
	if group == "adult":
		w["hips"] = (float(L.get("hips", 1.0)) - 1.0) * 2.2
		w["butt"] = (float(L.get("butt", L.get("hips", 1.0))) - 1.0) * 2.0
		w["shoulders"] = (float(L.get("shoulders", 1.0)) - 1.0) * 2.0
		w["belly"] = float(L.get("preg", 0.0)) * 1.0 + maxf(0.0, fat - 0.5) * 0.2
		if a == "teen": w["teen"] = 1.0
		elif a == "elder": w["elder"] = 1.0
	var h := float(L.get("height", 1.0)) - 1.0
	if h > 0: w["tall"] = h * 6.0
	else: w["short"] = -h * 6.0
	var eth: String = L.get("ethnic", "")
	if eth != "": w[eth] = 0.6
	var face: Dictionary = L.get("face", {})
	for k in face: w[k] = float(face[k])
	return w

func apply_shape() -> void:
	shaped = data.shaped(weights)
	joint_h = data.joint_heads(weights)
	for m in morph_meshes:
		for n in weights:
			var i := m.find_blend_shape_by_name(n)
			if i >= 0: m.set_blend_shape_value(i, weights[n])
	# re-pose skeleton rest to the shaped joints, with fresh bind poses for deformable meshes
	if skin_rigid == null: skin_rigid = body_mi.skin.duplicate() if body_mi.skin else null
	skin_new = Skin.new()
	for i in data.bones.size():
		var bi := skel.find_bone(data.bones[i]); if bi < 0: continue
		var par := data.parents[i]
		var t := joint_h[i] - (joint_h[par] if par >= 0 else Vector3.ZERO)
		skel.set_bone_rest(bi, Transform3D(Basis(), t))
		skel.set_bone_pose_position(bi, t)
		skin_new.add_named_bind(data.bones[i], Transform3D(Basis(), -joint_h[i]))
	for m in morph_meshes:
		if data.rigid.has(String(m.name)): m.skin = _rigid_skin()
		else: m.skin = skin_new
	var pi := data.bones.find("pelvis"); var ri := data.bones.find("Root")
	pelvis_h = joint_h[pi].y - joint_h[ri].y
	skel.motion_scale = pelvis_h / CharAssets.REF_PELVIS

var _rskin: Skin
func _rigid_skin() -> Skin:
	if _rskin: return _rskin
	_rskin = Skin.new()
	for i in data.bones.size(): _rskin.add_named_bind(data.bones[i], Transform3D(Basis(), -data.heads[i]))
	return _rskin

# ---------------- materials ----------------
static var _skin_shader: Shader
func apply_skin_material() -> void:
	if _skin_shader == null: _skin_shader = load("res://shaders/skin.gdshader")
	if skin_mat == null:
		skin_mat = ShaderMaterial.new(); skin_mat.shader = _skin_shader
		mask_img = Image.create(128, 128, false, Image.FORMAT_R8); mask_tex = ImageTexture.create_from_image(mask_img)
	var orig: BaseMaterial3D = body_mi.mesh.surface_get_material(0)
	skin_mat.set_shader_parameter("albedo_tex", CharAssets.skin_texture(look))
	skin_mat.set_shader_parameter("tone", Color(look.get("skin", "#e8b896")))
	skin_mat.set_shader_parameter("tone_amount", float(look.get("toneAmt", 1.0)))
	skin_mat.set_shader_parameter("hide_mask", mask_tex)
	CharAssets.apply_makeup(skin_mat, look)
	body_mi.material_override = skin_mat
	for m in morph_meshes:
		match String(m.name):
			"Eyes": m.material_override = CharAssets.eye_material(look.get("eye", "brown"))
			"Brows": m.material_override = CharAssets.brow_material(look)
			"Lashes": m.material_override = CharAssets.lash_material(look)

# ---------------- clothing ----------------
func dress(p_outfit: Dictionary) -> void:
	outfit = p_outfit
	for k in proxies: proxies[k].queue_free()
	proxies.clear()
	mask_img.fill(Color(0, 0, 0))
	var items := CharAssets.resolve_outfit(look, outfit, age)
	for it in items:
		var a := ProxyAsset.load_asset(it.path)
		if not a.ok: continue  # skip missing clothing instead of building an empty mesh
		var mat := CharAssets.proxy_material(it)
		var mesh := a.build_mesh(shaped, mat, true, it.get("inflate", 0.0))
		var mi := MeshInstance3D.new(); mi.name = it.slot; mi.mesh = mesh
		skel.add_child(mi); mi.skeleton = mi.get_path_to(skel); mi.skin = skin_new
		mi.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_ON
		proxies[it.slot] = mi
		if it.get("hide_body", true):
			for v in a.deletes:
				if v < 16384: mask_img.set_pixel(v % 128, v / 128, Color(1, 0, 0))
	mask_tex.update(mask_img)

func set_expression(name: String, v: float) -> void:
	expr[name] = v
	for m in morph_meshes:
		var i := m.find_blend_shape_by_name(name)
		if i >= 0: m.set_blend_shape_value(i, v + float(weights.get(name, 0.0)))

func head_position() -> Vector3:
	if skel == null: return global_position + Vector3(0, 1.6, 0)
	var bi := skel.find_bone("head")
	if bi < 0: return global_position + Vector3(0, 1.6, 0)
	var p := skel.get_bone_global_pose(bi).origin
	return skel.global_transform * (p + Vector3(0, .09, .02))
