class_name ProxyAsset
extends RefCounted
## Clothing / hair / shoe mesh bound to the MakeHuman base mesh (.mhclo style binding).
## Fitted at runtime to any body shape; skinned with the body's weights.

static var _cache := {}

var id: String
var ok := false          # false if the .prx file is missing (e.g. not packed into the APK)
var nsplit := 0
var ntris := 0
var nprox := 0
var refs := PackedInt32Array()
var rw := PackedFloat32Array()
var offs := PackedVector3Array()
var scale_ref := []   # 3 x [a, b, dist]
var pmap := PackedInt32Array()
var uvs := PackedVector2Array()
var tris := PackedInt32Array()
var bones := PackedInt32Array()
var weights := PackedFloat32Array()
var deletes := PackedInt32Array()

static func load_asset(path: String) -> ProxyAsset:
	if _cache.has(path): return _cache[path]
	var p := ProxyAsset.new(); p._load(path); _cache[path] = p; return p

func _load(path: String) -> void:
	id = path.get_file().get_basename()
	var f := FileAccess.open(path, FileAccess.READ)
	if f == null: push_error("missing proxy " + path); return
	ok = true
	f.get_buffer(4); f.get_32()
	nsplit = f.get_32(); ntris = f.get_32(); nprox = f.get_32()
	refs = f.get_buffer(nprox * 12).to_int32_array()
	rw = f.get_buffer(nprox * 12).to_float32_array()
	offs = BodyData._vec3(f.get_buffer(nprox * 12).to_float32_array())
	for i in 3:
		var a := f.get_32(); var b := f.get_32(); var d := f.get_float()
		if a > 0x7fffffff: a -= 0x100000000
		if b > 0x7fffffff: b -= 0x100000000
		scale_ref.append([a, b, d])
	pmap = f.get_buffer(nsplit * 4).to_int32_array()
	var uvf := f.get_buffer(nsplit * 8).to_float32_array()
	uvs.resize(nsplit)
	for i in nsplit: uvs[i] = Vector2(uvf[i * 2], uvf[i * 2 + 1])
	tris = f.get_buffer(ntris * 12).to_int32_array()
	var bb := f.get_buffer(nprox * 8); bones.resize(nprox * 4)
	for i in nprox * 4: bones[i] = bb.decode_u16(i * 2)
	weights = f.get_buffer(nprox * 16).to_float32_array()
	var nd := f.get_32()
	deletes = f.get_buffer(nd * 4).to_int32_array()

## Fit to shaped body positions; returns mesh arrays (positions, normals, uv, bones, weights, indices)
func build_arrays(shaped: PackedVector3Array, inflate := 0.0) -> Array:
	var sc := Vector3.ONE
	for k in 3:
		var s = scale_ref[k]
		if s[0] >= 0 and s[2] > 0.0:
			sc[k] = absf(shaped[s[0]][k] - shaped[s[1]][k]) / s[2]
	var P := PackedVector3Array(); P.resize(nprox)
	for i in nprox:
		var j := i * 3
		P[i] = shaped[refs[j]] * rw[j] + shaped[refs[j + 1]] * rw[j + 1] + shaped[refs[j + 2]] * rw[j + 2] + offs[i] * sc
	# smooth normals over proxy vertices (seams share normals)
	var N := PackedVector3Array(); N.resize(nprox)
	for t in range(0, tris.size(), 3):
		var a := pmap[tris[t]]; var b := pmap[tris[t + 1]]; var c := pmap[tris[t + 2]]
		var fn := (P[b] - P[a]).cross(P[c] - P[a])
		N[a] += fn; N[b] += fn; N[c] += fn
	for i in nprox: N[i] = N[i].normalized()
	if inflate != 0.0:
		for i in nprox: P[i] += N[i] * inflate
	var pos := PackedVector3Array(); pos.resize(nsplit)
	var nor := PackedVector3Array(); nor.resize(nsplit)
	var bn := PackedInt32Array(); bn.resize(nsplit * 4)
	var wt := PackedFloat32Array(); wt.resize(nsplit * 4)
	for i in nsplit:
		var o := pmap[i]; pos[i] = P[o]; nor[i] = N[o]
		for k in 4: bn[i * 4 + k] = bones[o * 4 + k]; wt[i * 4 + k] = weights[o * 4 + k]
	var arr := []; arr.resize(Mesh.ARRAY_MAX)
	arr[Mesh.ARRAY_VERTEX] = pos; arr[Mesh.ARRAY_NORMAL] = nor; arr[Mesh.ARRAY_TEX_UV] = uvs
	arr[Mesh.ARRAY_BONES] = bn; arr[Mesh.ARRAY_WEIGHTS] = wt
	# Godot winding is clockwise for front faces: reverse
	var idx := PackedInt32Array(); idx.resize(tris.size())
	for t in range(0, tris.size(), 3): idx[t] = tris[t]; idx[t + 1] = tris[t + 2]; idx[t + 2] = tris[t + 1]
	arr[Mesh.ARRAY_INDEX] = idx
	return arr

func build_mesh(shaped: PackedVector3Array, mat: Material, tangents := true, inflate := 0.0) -> ArrayMesh:
	var arr := build_arrays(shaped, inflate)
	var m := ArrayMesh.new()
	if tangents:
		var st := SurfaceTool.new(); st.create_from_arrays(arr); st.generate_tangents()
		arr = st.commit_to_arrays()
	m.add_surface_from_arrays(Mesh.PRIMITIVE_TRIANGLES, arr)
	m.surface_set_material(0, mat)
	return m
