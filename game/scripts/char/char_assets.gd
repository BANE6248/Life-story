class_name CharAssets
extends RefCounted
## Asset catalog + material factory for characters.

static var catalog := {}
static var _mats := {}
static var _tex := {}
static var _hair_shader: Shader
static var _cloth_shader: Shader
static var _anims: AnimationLibrary
const REF_PELVIS := 0.825

static func anim_library() -> AnimationLibrary:
	if _anims == null:
		_anims = AnimationLibrary.new()
		var d := DirAccess.open("res://assets/anims")
		for f in d.get_files():
			f = f.trim_suffix(".remap")
			if f.ends_with(".tres") or f.ends_with(".res"): _anims.add_animation(f.get_basename(), load("res://assets/anims/" + f))
	return _anims

static func cat() -> Dictionary:
	if catalog.is_empty():
		catalog = JSON.parse_string(FileAccess.get_file_as_string("res://assets/wear/catalog.json"))
	return catalog

static func tex(path: String) -> Texture2D:
	if not _tex.has(path): _tex[path] = load(path) if ResourceLoader.exists(path) else null
	return _tex[path]

static var _lum := {}
## mean red channel of a hair texture's opaque texels (hair shaders read colour structure from .r); used to normalise
## dark textures so a chosen hair colour looks the same on every style
static func hair_lum(path: String) -> float:
	if _lum.has(path): return _lum[path]
	var m := .5
	var t := tex(path)
	if t:
		var img := t.get_image()
		if img:
			if img.is_compressed(): img.decompress()
			img = img.duplicate(); img.convert(Image.FORMAT_RGBA8); img.resize(48, 48, Image.INTERPOLATE_BILINEAR)
			var sum := 0.0; var n := 0
			for y in 48:
				for x in 48:
					var c := img.get_pixel(x, y)
					if c.a > .5: sum += c.r; n += 1
			if n > 20: m = sum / n
	_lum[path] = clampf(m, .08, 1.0); return _lum[path]

static func skin_texture(look: Dictionary) -> Texture2D:
	var g := "m" if look.get("gender", "f") == "m" else "f"
	if look.get("_age", "") == "elder": g += "_old"
	return tex("res://assets/chars/skin_%s.jpg" % g)

static func apply_makeup(m: ShaderMaterial, L: Dictionary) -> void:
	m.set_shader_parameter("makeup_mask", tex("res://assets/chars/makeup_mask.png"))
	m.set_shader_parameter("detail_normal", tex("res://assets/chars/pores_n.png"))
	var lip = L.get("lip", null)
	m.set_shader_parameter("lip_amount", float(L.get("lipAmt", 0.7)) if lip else 0.0)
	if lip: m.set_shader_parameter("lip_color", Color(lip))
	m.set_shader_parameter("lip_gloss", 1.0 if L.get("gloss", false) else 0.3)
	var sh = L.get("shadow", null)
	m.set_shader_parameter("shadow_amount", float(L.get("shadowAmt", 0.5)) if sh else 0.0)
	if sh: m.set_shader_parameter("shadow_color", Color(sh))
	var bl = L.get("blush", null)
	m.set_shader_parameter("blush_amount", float(L.get("blushAmt", 0.5)) if bl else 0.0)
	if bl: m.set_shader_parameter("blush_color", Color(bl))
	m.set_shader_parameter("liner_amount", float(L.get("liner", 0.0)))
	m.set_shader_parameter("freckles", 1.0 if L.get("freckles", false) else 0.0)

static func eye_material(name: String) -> Material:
	var k := "eye_" + name
	if not _mats.has(k):
		var m := StandardMaterial3D.new()
		m.albedo_texture = tex("res://assets/chars/eyes/%s.png" % name)
		if m.albedo_texture == null: m.albedo_texture = tex("res://assets/chars/eyes/brown.png")
		m.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA_SCISSOR; m.alpha_scissor_threshold = 0.5
		m.roughness = 0.08; m.clearcoat_enabled = true; m.clearcoat = 1.0; m.clearcoat_roughness = 0.02
		m.metallic_specular = 0.7
		_mats[k] = m
	return _mats[k]

static func brow_material(L: Dictionary) -> Material:
	var style: String = L.get("brows", "eyebrow001")
	var col: String = L.get("browCol", L.get("hair", {}).get("c1", "#3a2618"))
	var k := "brow_%s_%s" % [style, col]
	if not _mats.has(k):
		var m := StandardMaterial3D.new()
		m.albedo_texture = tex("res://assets/chars/brows/%s.png" % style); m.albedo_color = Color(col).darkened(0.15)
		m.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA_SCISSOR; m.alpha_scissor_threshold = 0.25
		m.alpha_antialiasing_mode = BaseMaterial3D.ALPHA_ANTIALIASING_ALPHA_TO_COVERAGE
		m.cull_mode = BaseMaterial3D.CULL_DISABLED; m.roughness = 0.85
		_mats[k] = m
	return _mats[k]

static func lash_material(L: Dictionary) -> Material:
	var style: String = L.get("lashStyle", "eyelashes01" if L.get("gender", "f") == "m" else "eyelashes02")
	var k := "lash_" + style
	if not _mats.has(k):
		var m := StandardMaterial3D.new()
		var t := tex("res://assets/chars/lashes/%s.png" % style)
		m.albedo_texture = t if t else tex("res://assets/chars/lashes/eyelashes01.png")
		m.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA_SCISSOR; m.alpha_scissor_threshold = 0.3
		m.alpha_antialiasing_mode = BaseMaterial3D.ALPHA_ANTIALIASING_ALPHA_TO_COVERAGE
		m.cull_mode = BaseMaterial3D.CULL_DISABLED; m.roughness = 0.9; m.albedo_color = Color(0.1, 0.08, 0.08)
		_mats[k] = m
	return _mats[k]

## outfit -> list of proxy items {path, slot, item, sel}
static func resolve_outfit(look: Dictionary, outfit: Dictionary, age: String) -> Array:
	var out := []
	var c := cat()
	var hair: Dictionary = look.get("hair", {})
	var hid: String = hair.get("style", "")
	if c.has(hid): out.append({"path": c[hid].path, "slot": "hair", "item": c[hid], "sel": hair, "hide_body": false})
	for slot in outfit:
		var sel = outfit[slot]
		if typeof(sel) != TYPE_DICTIONARY: continue
		var id: String = sel.get("id", "")
		if not c.has(id): continue
		out.append({"path": c[id].path, "slot": slot, "item": c[id], "sel": sel})
	return out

static func proxy_material(it: Dictionary) -> Material:
	var item: Dictionary = it.item; var sel: Dictionary = it.sel; var mi: Dictionary = item.mat
	var is_hair: bool = item.slot == "hair"
	var key := "%s|%s" % [item.id, JSON.stringify(sel)]
	if _mats.has(key): return _mats[key]
	var m := ShaderMaterial.new()
	if is_hair:
		if _hair_shader == null: _hair_shader = load("res://shaders/hair.gdshader")
		m.shader = _hair_shader
		m.set_shader_parameter("color_root", Color(sel.get("c1", "#3a2618")).darkened(0.12))
		m.set_shader_parameter("color_tip", Color(sel.get("c2", sel.get("c1", "#3a2618"))) if sel.get("ombre", false) else Color(sel.get("c1", "#3a2618")))
	else:
		if _cloth_shader == null: _cloth_shader = load("res://shaders/cloth.gdshader")
		m.shader = _cloth_shader
		m.set_shader_parameter("hue_shift", float(sel.get("hue", 0.0)))
		m.set_shader_parameter("sat_mul", float(sel.get("sat", 1.0)))
		m.set_shader_parameter("val_mul", float(sel.get("val", 1.0)))
		if sel.has("tint"): m.set_shader_parameter("tint", Color(sel.tint)); m.set_shader_parameter("tint_amount", float(sel.get("tintAmt", 1.0)))
		m.set_shader_parameter("use_alpha", G.truthy(mi.get("alpha", false)))
	var d: String = item.dir
	if mi.has("diffuse"): m.set_shader_parameter("albedo_tex", tex(d + mi.diffuse))
	if is_hair and mi.has("diffuse"): m.set_shader_parameter("lum_norm", .62 / hair_lum(d + mi.diffuse))
	if mi.has("normal"): m.set_shader_parameter("normal_tex", tex(d + mi.normal)); m.set_shader_parameter("use_normal", true)
	if mi.has("ao"): m.set_shader_parameter("ao_tex", tex(d + mi.ao)); m.set_shader_parameter("use_ao", true)
	_mats[key] = m
	return m
