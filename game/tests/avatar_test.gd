extends Node3D
func setup(args):
	var looks = JSON.parse_string(args.get("looks", "[{}]"))
	var outfits = JSON.parse_string(args.get("outfits", "[{}]"))
	var sp := float(args.get("sp", "0.7"))
	for i in looks.size():
		var a := Avatar.new(); add_child(a)
		var t0 := Time.get_ticks_msec()
		var of = outfits[i % outfits.size()]
		if looks[i].has("_cat"):   # random outfit of a category, through the game's own outfit rules
			seed(int(looks[i].get("_seed", i)))
			var lk = Looks.random_look(looks[i].get("gender", "f"), looks[i].get("_age", "adult")); lk.merge(looks[i], true); looks[i] = lk
			of = Looks.layers(lk, Looks.random_outfit(lk.get("gender", "f"), looks[i]._cat, lk.get("_age", "adult")), lk.get("_age", "adult"))
			print("OUTFIT ", i, " ", of.keys(), " ", of.values().map(func(x): return x.get("id")))
		a.build(looks[i], looks[i].get("_age", "adult"), of)
		print("build ms ", Time.get_ticks_msec() - t0)
		var cols: int = int(args.get("cols", "99")); var r: int = int(i) / cols; var cidx: int = int(i) % cols; var nrow: int = mini(cols, looks.size())
		a.position.x = (cidx - (nrow - 1) / 2.0) * sp; a.position.z = -r * float(args.get("rowsp", "1.6"))
		a.rotation_degrees.y = float(looks[i].get("_ry", 0))
		if looks[i].has("_anim"):
			a.anim.play(looks[i]["_anim"]); a.anim.seek(float(looks[i].get("_t", 1.0)), true)
		elif args.has("anim"):
			a.anim.play(args["anim"]); a.anim.seek(float(args.get("t", "0")) + i * float(args.get("dt", "0.25")), true)

func _process(_d): pass
