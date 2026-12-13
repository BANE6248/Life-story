extends SceneTree
func _init():
	for p in ["res://scripts/core/data_fns.gd", "res://scripts/core/data.gd", "res://scripts/core/g.gd", "res://scripts/core/lots.gd", "res://scripts/char/looks.gd", "res://scripts/core/sim.gd", "res://scripts/core/acts.gd", "res://scripts/core/life.gd"]:
		var s = load(p)
		print(p, " -> ", "OK" if s and s.can_instantiate() else "FAIL")
	quit()
