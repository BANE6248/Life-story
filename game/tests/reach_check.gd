extends SceneTree
## Headless check: every object slot on every generated lot can be reached from the lot entry.
## godot --headless --path game -s tests/reach_check.gd
var _n := 0
func _process(_d: float) -> bool:
	_n += 1
	if _n < 3: return false
	var Life = root.get_node("Life"); var Lots = root.get_node("Lots"); var G = root.get_node("G")
	var bad := 0; var total := 0
	for sd in [1, 2, 3]:
		seed(sd); Life.new_world()
		for lot in G.S.lots:
			var e = Lots.entry_point(lot)
			for o in lot.objects:
				var n: int = Lots.obj_slots(o).size()
				for si in n:
					total += 1
					var info: Dictionary = Lots.slot_info(lot, o, si)
					var why := ""
					if info.tiles.is_empty(): why = "no free stand tile"
					elif Lots.find_path(lot, e[0] + .5, e[1] + .5, info.tiles) == null: why = "no path from entry"
					if why != "":
						bad += 1
						if sd == 1: print("UNREACH %s [%s] %s#%d at %d,%d rot %d slot %d: %s" % [lot.name, lot.type, o.type, o.id, o.x, o.y, o.rot, si, why])
	print("REACH bad=%d total=%d" % [bad, total])
	return true
