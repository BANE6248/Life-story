extends SceneTree
## Prints an ASCII map of a generated lot: godot --headless --path game -s tests/lot_map.gd -- <lot index>
var _n := 0
func _process(_d: float) -> bool:
	_n += 1
	if _n < 3: return false
	var Life = root.get_node("Life"); var Lots = root.get_node("Lots"); var G = root.get_node("G")
	seed(1); Life.new_world()
	var idx := int(OS.get_cmdline_user_args()[0]) if OS.get_cmdline_user_args().size() else 0
	var lot = G.S.lots[idx]
	var grid := []
	for y in lot.h: var row := []; row.resize(lot.w * 2); row.fill(" "); grid.append(row)
	for y in lot.h:
		for x in lot.w:
			grid[y][x * 2] = "#" if lot.occ[y * lot.w + x] != 0 else "."
			if Lots.edge_blocked(lot, x, y, 1, 0): grid[y][x * 2 + 1] = "|"
	var legend := []
	var k := 0
	for o in lot.objects:
		var ch = char(97 + k % 26) if k < 26 else char(65 + (k - 26) % 26)
		var d = Lots.obj_def(o)
		legend.append("%s=%s(%d,%d r%d %dx%d acts=%s)" % [ch, o.type, o.x, o.y, o.rot, d.w, d.d, d.get("acts", [])])
		for t in Lots.fp_tiles(o): if Lots.in_lot(lot, t[0], t[1]): grid[t[1]][t[0] * 2] = ch
		k += 1
	print("MAP ", lot.name, " ", lot.w, "x", lot.h, " entry ", Lots.entry_point(lot))
	for y in lot.h:
		var top := ""
		for x in lot.w: top += ("--" if Lots.edge_blocked(lot, x, y, 0, -1) else "  ")
		print("MAP   ", top); print("MAP %2d " % y, "".join(grid[y]))
	for l in legend: print("MAP ", l)
	return true
