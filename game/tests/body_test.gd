extends Node3D
func setup(args):
	var n: Node3D = load("res://assets/chars/body_adult.glb").instantiate(); add_child(n)
	var sets = args.get("morph", "").split(";", false)
	for m in find_children("*", "MeshInstance3D", true, false):
		for s in sets:
			var kv = s.split(":"); var i = m.find_blend_shape_by_name(kv[0])
			if i >= 0: m.set_blend_shape_value(i, float(kv[1]))
	rotation_degrees.y = float(args.get("ry", "0"))
