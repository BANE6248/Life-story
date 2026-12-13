class_name BodyData
extends RefCounted
## Runtime body data for one age group: base vertex positions (incl. helper geometry),
## sparse morph deltas, joint positions per morph, and per-vertex bone weights.
## Used to fit clothing / hair proxies and to re-pose the skeleton for any body shape.

static var _cache := {}

var group: String
var nverts := 0
var base := PackedVector3Array()
var morph_names: PackedStringArray = []
var morph_index := {}
var m_idx: Array[PackedInt32Array] = []
var m_d: Array[PackedVector3Array] = []
var bones: PackedStringArray = []
var parents: PackedInt32Array = []
var heads := PackedVector3Array()
var joint_deltas := {}   # morph name -> PackedVector3Array
var vbones := PackedInt32Array()   # nverts*4
var vweights := PackedFloat32Array()  # nverts*4
var rigid: PackedStringArray = []
var scene: PackedScene

static func get_group(g: String) -> BodyData:
	if not _cache.has(g):
		var b := BodyData.new(); b._load(g); _cache[g] = b
	return _cache[g]

func _load(g: String) -> void:
	group = g
	var info: Dictionary = JSON.parse_string(FileAccess.get_file_as_string("res://assets/chars/body_%s.json" % g))
	bones = PackedStringArray(info.bones); parents = PackedInt32Array(info.parents)
	for h in info.heads: heads.append(Vector3(h[0], h[1], h[2]))
	morph_names = PackedStringArray(info.morphs)
	for i in morph_names.size(): morph_index[morph_names[i]] = i
	for n in info.joint_deltas:
		var arr := PackedVector3Array()
		for d in info.joint_deltas[n]: arr.append(Vector3(d[0], d[1], d[2]))
		joint_deltas[n] = arr
	rigid = PackedStringArray(info.get("rigid", []))
	var f := FileAccess.open("res://assets/chars/body_%s.fit" % g, FileAccess.READ)
	if f == null: push_error("missing body data body_%s.fit" % g); return
	f.get_buffer(4)
	nverts = f.get_32(); var nm := f.get_32()
	base = _vec3(f.get_buffer(nverts * 12).to_float32_array())
	for i in nm:
		var c := f.get_32()
		m_idx.append(f.get_buffer(c * 4).to_int32_array())
		m_d.append(_vec3(f.get_buffer(c * 12).to_float32_array()))
	var bb := f.get_buffer(nverts * 8)  # uint16 x4
	vbones.resize(nverts * 4)
	for i in nverts * 4: vbones[i] = bb.decode_u16(i * 2)
	vweights = f.get_buffer(nverts * 16).to_float32_array()
	scene = load("res://assets/chars/body_%s.glb" % g)

static func _vec3(a: PackedFloat32Array) -> PackedVector3Array:
	var out := PackedVector3Array(); out.resize(a.size() / 3)
	for i in out.size(): out[i] = Vector3(a[i * 3], a[i * 3 + 1], a[i * 3 + 2])
	return out

## positions of all base-mesh vertices for the given morph weights
func shaped(weights: Dictionary) -> PackedVector3Array:
	var p := base.duplicate()
	for n in weights:
		var w: float = weights[n]
		if absf(w) < 0.001 or not morph_index.has(n): continue
		var mi: int = morph_index[n]; var ix := m_idx[mi]; var d := m_d[mi]
		for j in ix.size(): p[ix[j]] += d[j] * w
	return p

func joint_heads(weights: Dictionary) -> PackedVector3Array:
	var h := heads.duplicate()
	for n in weights:
		var w: float = weights[n]
		if absf(w) < 0.001 or not joint_deltas.has(n): continue
		var d: PackedVector3Array = joint_deltas[n]
		for j in h.size(): h[j] += d[j] * w
	return h
