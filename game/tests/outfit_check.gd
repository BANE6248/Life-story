extends SceneTree
## Headless check of random outfits: kids never get grown-up items, and after Looks.layers() everyone is covered.
## godot --headless --path game -s tests/outfit_check.gd
var _n := 0
func _process(_d: float) -> bool:
	_n += 1
	if _n < 3: return false
	var Looks = root.get_node("Looks"); var W: Dictionary = Looks.W
	var bad := 0; var n := 0; var seen := {}
	for age in ["baby", "child", "teen", "ya", "adult", "elder"]:
		for g in ["f", "m"]:
			for i in 60:
				var outs: Dictionary = Looks.random_outfits(g, age)
				for cat in outs:
					n += 1
					var lay: Dictionary = Looks.layers({"gender": g, "_age": age}, outs[cat])
					var top := false; var bot := false; var probs := []
					for k in lay:
						var it = W.get(lay[k].get("id", ""))
						if it == null: probs.append("missing " + str(lay[k])); continue
						if Looks.is_kid(age) and it.get("adult", false): probs.append("adult item " + it.id)
						if age == "baby" and k in ["shoes", "glasses", "ears"]: probs.append("baby " + k)
						match it.slot:
							"full": top = true; bot = true
							"top": top = true
							"bottom": bot = true
							"under", "swim":
								var c: String = it.get("cover", "both")
								if c != "bottom": top = true
								if c != "top": bot = true
					if not bot or (g == "f" and not top) or (Looks.is_kid(age) and not top): probs.append("uncovered top=%s bottom=%s" % [top, bot])
					if probs.size():
						bad += 1
						var key := "%s/%s/%s: %s" % [age, g, cat, probs]
						if not seen.has(key) and seen.size() < 40: seen[key] = 1; print("OUTFIT ", key, " ", lay.keys())
	print("OUTFITS bad=%d of %d" % [bad, n])
	return true
