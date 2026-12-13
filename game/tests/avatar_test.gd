extends Node3D
func setup(args):
	var looks = JSON.parse_string(args.get("looks", "[{}]"))
	var outfits = JSON.parse_string(args.get("outfits", "[{}]"))
	var sp := float(args.get("sp", "0.7"))
	for i in looks.size():
		var a := Avatar.new(); add_child(a)
		var t0 := Time.get_ticks_msec()
		a.build(looks[i], looks[i].get("_age", "adult"), outfits[i % outfits.size()])
		print("build ms ", Time.get_ticks_msec() - t0)
		var cols: int = int(args.get("cols", "99")); var r: int = int(i) / cols; var cidx: int = int(i) % cols; var nrow: int = mini(cols, looks.size())
		a.position.x = (cidx - (nrow - 1) / 2.0) * sp; a.position.z = -r * float(args.get("rowsp", "1.6"))
		a.rotation_degrees.y = float(looks[i].get("_ry", 0))
		if looks[i].has("_anim"):
			a.anim.play(looks[i]["_anim"]); a.anim.seek(float(looks[i].get("_t", 1.0)), true)
		elif args.has("anim"):
			a.anim.play(args["anim"]); a.anim.seek(float(args.get("t", "0")) + i * float(args.get("dt", "0.25")), true)

func _process(_d): pass
