extends Node
## Lots: grid, walls, objects, pathfinding, templates (port of legacy lot.js).
## lot = {id,name,type,w,h,objects[],ownerHH,basePrice,wallCount,floorValue,forSale, floors:PackedByteArray, hW, vW, occ:PackedInt32Array, surf:{}, objMap:{}}

const NONE := 255
const FRONT := [[0, 1], [1, 0], [0, -1], [-1, 0]]
const DIRS8 := [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]
const DIRS4 := [[1, 0], [-1, 0], [0, 1], [0, -1]]

func w_style(v: int) -> int: return v & 31
func w_open(v: int) -> int: return v >> 5

func new_lot(o: Dictionary) -> Dictionary:
	var w: int = o.get("w", 20); var h: int = o.get("h", 16)
	var lot = {"id": G.uid(), "name": "Lot", "type": "home", "w": w, "h": h, "objects": [], "ownerHH": null, "basePrice": 6000, "wallCount": 0, "floorValue": 0, "forSale": false}
	lot.merge(o, true)
	var f = PackedByteArray(); f.resize(w * h); f.fill(NONE); lot.floors = f
	var hw = PackedByteArray(); hw.resize(w * (h + 1)); lot.hW = hw
	var vw = PackedByteArray(); vw.resize((w + 1) * h); lot.vW = vw
	rebuild_occ(lot); return lot

func obj_def(o) -> Dictionary: return D.OBJ.get(o.type, {})
func obj_dims(o) -> Array:
	var d = obj_def(o)
	return [int(d.d), int(d.w)] if int(o.rot) & 1 else [int(d.w), int(d.d)]
func fp_tiles(o) -> Array:
	var wd = obj_dims(o); var t = []
	for j in wd[1]:
		for i in wd[0]: t.append([int(o.x) + i, int(o.y) + j])
	return t
func obj_center(o) -> Vector2:
	var wd = obj_dims(o); return Vector2(o.x + wd[0] / 2.0, o.y + wd[1] / 2.0)
func l2w(o, lx: float, ly: float) -> Vector2:
	var d = obj_def(o); var c = obj_center(o)
	var u = lx - d.w / 2.0; var v = ly - d.d / 2.0
	var th: float = o.rot * PI / 2; var cs = roundf(cos(th)); var sn = roundf(sin(th))
	return Vector2(c.x + u * cs + v * sn, c.y - u * sn + v * cs)

func rebuild_occ(lot: Dictionary) -> void:
	var occ = PackedInt32Array(); occ.resize(lot.w * lot.h); lot.occ = occ
	lot.surf = {}; lot.wallCount = 0; lot.floorValue = 0
	for o in lot.objects:
		var d = obj_def(o)
		if d.is_empty(): continue
		for t in fp_tiles(o):
			var x: int = t[0]; var y: int = t[1]
			if x < 0 or y < 0 or x >= lot.w or y >= lot.h: continue
			if d.get("solid") and not d.get("wall") and not d.get("onSurface"): lot.occ[y * lot.w + x] = int(o.id)
			if d.get("surface", 0) > 0: lot.surf["%d,%d" % [x, y]] = o
	for v in lot.hW: if w_style(v): lot.wallCount += 1
	for v in lot.vW: if w_style(v): lot.wallCount += 1
	for f in lot.floors:
		if f != NONE and f and f < D.FLOORS.size() and D.FLOORS[f]: lot.floorValue += D.FLOORS[f].get("price", 0)
	lot.objMap = {}
	for o in lot.objects: lot.objMap[int(o.id)] = o

func in_lot(lot, x: int, y: int) -> bool: return x >= 0 and y >= 0 and x < lot.w and y < lot.h
func edge_val(lot, x: int, y: int, dx: int, dy: int) -> int:
	if dx == 1: return lot.vW[y * (lot.w + 1) + x + 1]
	if dx == -1: return lot.vW[y * (lot.w + 1) + x]
	if dy == 1: return lot.hW[(y + 1) * lot.w + x]
	return lot.hW[y * lot.w + x]
func edge_blocked(lot, x: int, y: int, dx: int, dy: int) -> bool:
	if not in_lot(lot, x, y) and not in_lot(lot, x + dx, y + dy): return false
	var v = edge_val(lot, clampi(x, 0, lot.w - 1), clampi(y, 0, lot.h - 1), dx, dy)
	return w_style(v) != 0 and w_open(v) != 1
func walkable(lot, x: int, y: int, ignore = null) -> bool:
	if not in_lot(lot, x, y): return false
	var o: int = lot.occ[y * lot.w + x]
	return o == 0 or (ignore != null and ignore.has(y * lot.w + x))
func step_ok(lot, x: int, y: int, dx: int, dy: int, ignore = null) -> bool:
	if dx != 0 and dy != 0:
		return step_ok(lot, x, y, dx, 0, ignore) and step_ok(lot, x + dx, y, 0, dy, ignore) and step_ok(lot, x, y, 0, dy, ignore) and step_ok(lot, x, y + dy, dx, 0, ignore)
	if not walkable(lot, x + dx, y + dy, ignore): return false
	return not edge_blocked(lot, x, y, dx, dy)

## A* on the tile grid (8-dir). goals: Array of [x,y]. Returns Array of [x,y] or null.
func find_path(lot, sx: float, sy: float, goals: Array, ignore := []) -> Variant:
	var x0 = int(floor(sx)); var y0 = int(floor(sy)); var W: int = lot.w; var H: int = lot.h
	var gset = {}
	for g in goals:
		if in_lot(lot, int(g[0]), int(g[1])): gset[int(g[1]) * W + int(g[0])] = true
	if gset.is_empty(): return null
	if gset.has(y0 * W + x0): return [[x0, y0]]
	var ig = {}
	for k in ignore: ig[int(k[1]) * W + int(k[0])] = true
	ig[y0 * W + x0] = true
	for k in gset: ig[k] = true
	var garr = []
	for k in gset: garr.append(Vector2i(k % W, k / W))
	var N = W * H
	var gs = PackedFloat32Array(); gs.resize(N); gs.fill(1e9)
	var came = PackedInt32Array(); came.resize(N); came.fill(-1)
	var closed = PackedByteArray(); closed.resize(N)
	var start = y0 * W + x0; gs[start] = 0
	var open = [[_h(garr, x0, y0), start]]; var it = 0
	while open.size() and it < 6000:
		it += 1
		var bi = 0
		for i in range(1, open.size()):
			if open[i][0] < open[bi][0]: bi = i
		var cur: int = open[bi][1]; open.remove_at(bi)
		if closed[cur]: continue
		closed[cur] = 1
		var cx = cur % W; var cy = cur / W
		if gset.has(cur):
			var p = []; var c = cur
			while c != -1: p.append([c % W, c / W]); c = came[c]
			p.reverse(); return p
		for dd in DIRS8:
			var nx: int = cx + dd[0]; var ny: int = cy + dd[1]
			if not in_lot(lot, nx, ny): continue
			var ni = ny * W + nx
			if closed[ni]: continue
			if not step_ok(lot, cx, cy, dd[0], dd[1], ig): continue
			var g: float = gs[cur] + (1.414 if dd[0] != 0 and dd[1] != 0 else 1.0)
			if g < gs[ni]: gs[ni] = g; came[ni] = cur; open.append([g + _h(garr, nx, ny), ni])
	return null

func _h(garr: Array, x: int, y: int) -> float:
	var m = 1e9
	for g in garr:
		var ax = absi(g.x - x); var ay = absi(g.y - y)
		m = minf(m, maxi(ax, ay) + .41 * mini(ax, ay))
	return m

# ---------- slots / access ----------
func obj_slots(o) -> Array:
	var d = obj_def(o)
	if d.has("slots"): return d.slots
	if d.get("use") == "on": return [{"x": d.w / 2.0, "y": d.d / 2.0, "on": 1}]
	return [{"ax": int((d.w - 1) / 2), "ay": d.d}]

func _face_ang(r: int) -> float: return atan2(FRONT[r][0], FRONT[r][1])

## -> {stand: Vector2, face: float, tiles: [[x,y]...], on: bool, lie}
func slot_info(lot, o, si: int) -> Dictionary:
	var d = obj_def(o); var slots = obj_slots(o); var s: Dictionary = slots[si] if si < slots.size() else slots[0]
	var fr: Array = FRONT[int(o.rot)]
	if s.get("on"):
		var wp = l2w(o, s.x, s.y); var tx = int(floor(wp.x)); var tz = int(floor(wp.y))
		var cand = [[tx + fr[0], tz + fr[1]]]
		for dd in DIRS4: cand.append([tx + dd[0], tz + dd[1]])
		var tiles = cand.filter(func(c): return in_lot(lot, c[0], c[1]) and lot.occ[c[1] * lot.w + c[0]] == 0 and not edge_blocked(lot, c[0], c[1], tx - c[0], tz - c[1]))
		var fr2: int = (int(o.rot) + int(s.face)) % 4 if s.has("face") else int(o.rot)
		return {"stand": wp, "face": _face_ang(fr2), "tiles": tiles, "on": true, "lie": s.get("lie")}
	var dist: int = d.get("approach", 1)
	var ax: int = s.get("ax", 0); var ay: int = s.get("ay", d.d)
	var ay2: int = (d.d - 1 + dist) if ay >= d.d else (-dist if ay < 0 else ay)
	var wp = l2w(o, ax + .5, ay2 + .5); var tx = int(floor(wp.x)); var tz = int(floor(wp.y))
	var op = l2w(o, ax + .5, clampf(ay + (-1 if ay >= d.d else (1 if ay < 0 else 0)), .5, d.d - .5))
	var face = atan2(op.x - wp.x, op.y - wp.y)
	var free = func(c): return in_lot(lot, c[0], c[1]) and lot.occ[c[1] * lot.w + c[0]] == 0
	var tiles = [[tx, tz]].filter(free)
	var face_c := false
	if tiles.is_empty() and dist > 1:
		# preferred spot blocked (e.g. a coffee table in front of the TV): try closer along the same line
		for k in range(dist - 1, 0, -1):
			var w2 = l2w(o, ax + .5, (d.d - 1 + k if ay >= d.d else (-k if ay < 0 else ay)) + .5)
			var c2 = [int(floor(w2.x)), int(floor(w2.y))]
			if free.call(c2): tiles = [c2]; break
	if tiles.is_empty():
		# any free tile beside the footprint, not through a wall; nearest to the preferred spot first
		var fp := fp_tiles(o); var seen := {}
		if not d.get("solid") or d.get("onSurface"):
			for t in fp: if free.call(t): tiles.append(t); seen[t] = 1
		for t in fp:
			for dd in DIRS4:
				var c3 = [t[0] + dd[0], t[1] + dd[1]]
				if seen.has(c3) or fp.has(c3) or not free.call(c3) or edge_blocked(lot, c3[0], c3[1], -dd[0], -dd[1]): continue
				seen[c3] = 1; tiles.append(c3)
		tiles.sort_custom(func(a, b): return Vector2(a[0] + .5, a[1] + .5).distance_squared_to(wp) < Vector2(b[0] + .5, b[1] + .5).distance_squared_to(wp))
		face_c = tiles.size() > 0
	var stand = Vector2(tiles[0][0] + .5, tiles[0][1] + .5) if tiles.size() else wp
	return {"stand": stand, "face": face, "tiles": tiles, "on": false, "faceC": face_c}

func free_slot(o, sim_id) -> int:
	if not o.has("users"): o.users = []
	var us: Array = o.users; var n = obj_slots(o).size()
	while us.size() < n: us.append(null)
	for i in n:
		var u = us[i]
		if u == null or int(u) == int(sim_id): return i
		var su = G.sim_by_id(u)
		if su == null or su.get("cur") == null or int(su.cur.get("obj", -1)) != int(o.id): return i
	return -1

# ---------- placement ----------
func can_place(lot, o, ignore_id := -1) -> Variant:
	var d = obj_def(o); var fp = fp_tiles(o)
	for t in fp:
		var x: int = t[0]; var y: int = t[1]
		if not in_lot(lot, x, y): return "Out of lot"
		if d.get("onSurface"):
			var k = "%d,%d" % [x, y]
			if lot.surf.has(k):
				for p in lot.objects:
					if int(p.id) != ignore_id and p.get("id") != o.get("id") and obj_def(p).get("onSurface") and int(p.x) == x and int(p.y) == y: return "Surface occupied"
			elif lot.occ[y * lot.w + x] != 0 and lot.occ[y * lot.w + x] != ignore_id: return "Blocked"
			continue
		if d.get("wall"):
			var fr: Array = FRONT[int(o.rot)]
			var bv = edge_val(lot, x, y, -fr[0], -fr[1])
			if not w_style(bv) or w_open(bv): return "Needs a wall behind"
			for p in lot.objects:
				if int(p.id) != ignore_id and p.get("id") != o.get("id") and obj_def(p).get("wall") and int(p.x) == x and int(p.y) == y and int(p.rot) == int(o.rot): return "Wall spot taken"
			continue
		var oc: int = lot.occ[y * lot.w + x]
		if oc != 0 and oc != ignore_id: return "Blocked"
		if d.get("flat"):
			for p in lot.objects:
				if int(p.id) != ignore_id and p.get("id") != o.get("id") and obj_def(p).get("flat"):
					for pt in fp_tiles(p): if pt[0] == x and pt[1] == y: return "Blocked"
	if not d.get("wall") and not d.get("onSurface"):
		for t in fp:
			for dd in [[1, 0], [0, 1]]:
				var nx: int = t[0] + dd[0]; var ny: int = t[1] + dd[1]
				if fp.has([nx, ny]) and w_style(edge_val(lot, t[0], t[1], dd[0], dd[1])): return "Crosses a wall"
	if G.S.has("sims") and d.get("solid") and not d.get("wall") and not d.get("onSurface"):
		for s in G.S.sims:
			if s.get("lotId") == lot.id and not s.get("offlot") and fp.has([int(floor(s.x)), int(floor(s.y))]) and not (s.get("cur") and s.cur.get("obj") == o.get("id")): return "A Sim is standing there"
	return null

func surface_height_at(lot, x: int, y: int) -> float:
	var s = lot.surf.get("%d,%d" % [x, y])
	return float(obj_def(s).surface) if s else 0.0

func add_obj(lot, type: String, x: int, y: int, rot := 0, v := 0, extra := {}) -> Dictionary:
	var o = {"id": G.uid(), "type": type, "x": x, "y": y, "rot": rot, "v": v, "users": [], "state": {}}
	o.merge(extra, true)
	lot.objects.append(o); rebuild_occ(lot); return o
func try_add(lot, type: String, x: int, y: int, rot := 0, v := 0, extra := {}) -> Variant:
	var o = {"id": -1, "type": type, "x": x, "y": y, "rot": rot, "v": v}; o.merge(extra, true)
	if can_place(lot, o) != null: return null
	return add_obj(lot, type, x, y, rot, v, extra)
func remove_obj(lot, o) -> void:
	lot.objects.erase(o); rebuild_occ(lot)

# ---------- walls ----------
func set_h(lot, x: int, y: int, style: int, open := 0) -> void:
	if x < 0 or x >= lot.w or y < 0 or y > lot.h: return
	lot.hW[y * lot.w + x] = (style | (open << 5)) if style else 0
func set_v(lot, x: int, y: int, style: int, open := 0) -> void:
	if x < 0 or x > lot.w or y < 0 or y >= lot.h: return
	lot.vW[y * (lot.w + 1) + x] = (style | (open << 5)) if style else 0
func wall_line(lot, x0: int, y0: int, x1: int, y1: int, style: int) -> void:
	if y0 == y1:
		for x in range(mini(x0, x1), maxi(x0, x1)): set_h(lot, x, y0, style)
	elif x0 == x1:
		for y in range(mini(y0, y1), maxi(y0, y1)): set_v(lot, x0, y, style)
func room(lot, x0: int, y0: int, x1: int, y1: int, style: int, floor_id = null) -> void:
	wall_line(lot, x0, y0, x1, y0, style); wall_line(lot, x0, y1, x1, y1, style); wall_line(lot, x0, y0, x0, y1, style); wall_line(lot, x1, y0, x1, y1, style)
	if floor_id != null: paint_floor(lot, x0, y0, x1 - 1, y1 - 1, floor_id)
func paint_floor(lot, x0: int, y0: int, x1: int, y1: int, f: int) -> void:
	for y in range(mini(y0, y1), maxi(y0, y1) + 1):
		for x in range(mini(x0, x1), maxi(x0, x1) + 1):
			if in_lot(lot, x, y): lot.floors[y * lot.w + x] = f
func door(lot, horiz: bool, x: int, y: int) -> void:
	if horiz: set_h(lot, x, y, w_style(lot.hW[y * lot.w + x]) if w_style(lot.hW[y * lot.w + x]) else 1, 1)
	else: set_v(lot, x, y, w_style(lot.vW[y * (lot.w + 1) + x]) if w_style(lot.vW[y * (lot.w + 1) + x]) else 1, 1)
func win(lot, horiz: bool, x: int, y: int) -> void:
	if horiz: set_h(lot, x, y, w_style(lot.hW[y * lot.w + x]) if w_style(lot.hW[y * lot.w + x]) else 1, 2)
	else: set_v(lot, x, y, w_style(lot.vW[y * (lot.w + 1) + x]) if w_style(lot.vW[y * (lot.w + 1) + x]) else 1, 2)
func is_indoor(lot, x: int, y: int) -> bool:
	if not in_lot(lot, x, y): return false
	var f: int = lot.floors[y * lot.w + x]
	return f != NONE and f != 0 and not (f in [15, 9, 23, 24, 22]) and roofed(lot, x, y)
func roofed(lot, x: int, y: int) -> bool:
	var n = 0
	for dd in DIRS4:
		var cx = x; var cy = y; var hit = false
		for k in 40:
			if w_style(edge_val(lot, cx, cy, dd[0], dd[1])): hit = true; break
			cx += dd[0]; cy += dd[1]
			if not in_lot(lot, cx, cy): break
		if hit: n += 1
	return n == 4
func entry_point(lot) -> Array: return [int(lot.w / 2), int(lot.h) - 1]
func random_free_tile(lot, near = null, rad := 6.0) -> Array:
	for k in 80:
		var x: int; var y: int
		if near != null: x = int(floor(near[0] + G.rand(-rad, rad))); y = int(floor(near[1] + G.rand(-rad, rad)))
		else: x = G.rint(0, lot.w - 1); y = G.rint(0, lot.h - 1)
		if walkable(lot, x, y): return [x, y]
	return entry_point(lot)

func worth(lot) -> float:
	var v = 0.0
	for o in lot.objects: v += float(D.OBJ.get(o.type, {}).get("price", 0))
	return v + lot.get("wallCount", 0) * D.WALL_PRICE + lot.get("floorValue", 0) + lot.get("basePrice", 0)

# ---------- templates ----------
func tpl_starter(lot, pal := 0) -> void:
	var PAL = [{"ext": 17, "int": 1, "liv": 1, "bed": 5, "bath": 3, "kit": 4}, {"ext": 3, "int": 2, "liv": 18, "bed": 25, "bath": 17, "kit": 3}, {"ext": 13, "int": 8, "liv": 26, "bed": 11, "bath": 10, "kit": 20}, {"ext": 14, "int": 5, "liv": 2, "bed": 6, "bath": 3, "kit": 12}]
	var P: Dictionary = PAL[pal % 4]; var v = pal % 3
	room(lot, 3, 2, 15, 11, P.ext)
	paint_floor(lot, 3, 2, 7, 5, P.bed); paint_floor(lot, 8, 2, 10, 5, P.bath); paint_floor(lot, 11, 2, 14, 5, P.bed); paint_floor(lot, 3, 6, 9, 10, P.liv); paint_floor(lot, 10, 6, 14, 10, P.kit)
	wall_line(lot, 3, 6, 15, 6, P.int); wall_line(lot, 8, 2, 8, 6, P.int); wall_line(lot, 11, 2, 11, 6, P.int)
	door(lot, true, 7, 11); door(lot, true, 7, 6); door(lot, true, 9, 6); door(lot, true, 13, 6)
	win(lot, true, 5, 2); win(lot, true, 12, 2); win(lot, true, 4, 11); win(lot, true, 12, 11); win(lot, true, 13, 11); win(lot, false, 3, 8); win(lot, false, 15, 8); win(lot, false, 15, 3)
	add_obj(lot, "bed_double", 4, 2, 0, v); add_obj(lot, "table_small", 3, 2, 0, 1); add_obj(lot, "desk_lamp", 3, 2, 0); add_obj(lot, "dresser", 6, 2, 0, 1); add_obj(lot, "lamp_floor", 3, 5, 0, v); add_obj(lot, "painting", 7, 3, 3, 1)
	add_obj(lot, "toilet", 8, 2, 0, 0); add_obj(lot, "shower", 10, 2, 0, 0); add_obj(lot, "sink_bath", 8, 4, 1, 0); add_obj(lot, "mirror_wall", 8, 3, 1, 0)
	add_obj(lot, "bed_single", 14, 2, 0, v + 1); add_obj(lot, "computer", 11, 2, 0, v); add_obj(lot, "bookcase", 13, 2, 0)
	add_obj(lot, "sofa", 4, 6, 0, v); add_obj(lot, "table_coffee", 4, 8, 0, 0); add_obj(lot, "tv", 5, 10, 2, v); add_obj(lot, "chair_arm", 7, 8, 3, v); add_obj(lot, "plant_big", 3, 10, 0); add_obj(lot, "lamp_floor", 6, 6, 0, 1); add_obj(lot, "rug", 4, 7, 0, v); add_obj(lot, "plant_pot", 8, 10, 0, 0); add_obj(lot, "stereo", 3, 6, 0, 0); add_obj(lot, "vase_small", 5, 8, 0); add_obj(lot, "clock_wall", 8, 6, 0, 0)
	add_obj(lot, "fridge", 14, 10, 2, v); add_obj(lot, "counter", 13, 10, 2, v); add_obj(lot, "stove", 12, 10, 2, 0); add_obj(lot, "counter_sink", 11, 10, 2, v); add_obj(lot, "counter", 10, 10, 2, v); add_obj(lot, "microwave", 13, 10, 2); add_obj(lot, "kettle", 10, 10, 2)
	add_obj(lot, "table_dining", 11, 7, 0, 0); add_obj(lot, "chair_dining", 11, 6, 0, v); add_obj(lot, "chair_dining", 12, 6, 0, v); add_obj(lot, "chair_dining", 11, 8, 2, v); add_obj(lot, "chair_dining", 12, 8, 2, v); add_obj(lot, "trash", 9, 10, 2, 0); add_obj(lot, "succulent", 12, 7, 0); add_obj(lot, "lamp_floor", 14, 6, 0, 0)
	paint_floor(lot, 7, 11, 7, lot.h - 1, 9); paint_floor(lot, 16, 8, 17, lot.h - 1, 15)
	add_obj(lot, "mailbox", 8, lot.h - 2, 2, 0); add_obj(lot, "tree", 1, 3, 0, 0); add_obj(lot, "tree", 18, 3, 0, 1); add_obj(lot, "flowers", 4, 12, 0); add_obj(lot, "flowers", 5, 12, 0); add_obj(lot, "bush", 1, 9, 0); add_obj(lot, "bush", 1, 10, 0); add_obj(lot, "lamp_post", 6, 13, 0, 0); add_obj(lot, "statue", 9, 12, 2, 0)
	lot.basePrice = 1500

func tpl_venue(lot, type: String) -> void:
	var W: int = lot.w; var H: int = lot.h
	if type == "park":
		paint_floor(lot, 0, 8, W - 1, 9, 9); paint_floor(lot, 11, 0, 12, H - 1, 9)
		for p in [[1, 1], [6, 2], [20, 2], [2, 14], [21, 14], [16, 1], [8, 15]]: add_obj(lot, "tree" if randf() < .5 else "pine", p[0], p[1], 0, G.rint(0, 1))
		add_obj(lot, "bench_park", 3, 7, 0); add_obj(lot, "bench_park", 15, 7, 0); add_obj(lot, "bench_park", 7, 10, 2)
		add_obj(lot, "picnic", 3, 3, 0); add_obj(lot, "grill", 7, 4, 2); add_obj(lot, "swing", 16, 4, 0, 0); add_obj(lot, "chess", 14, 11, 0); add_obj(lot, "chess", 17, 11, 0); add_obj(lot, "hoop", 21, 9, 3)
		add_obj(lot, "fire_pit", 4, 12, 0); add_obj(lot, "flowers", 9, 6, 0); add_obj(lot, "flowers", 10, 6, 0); add_obj(lot, "flowers", 13, 6, 0); add_obj(lot, "lamp_post", 10, 10, 0); add_obj(lot, "lamp_post", 13, 7, 0)
		add_obj(lot, "telescope", 20, 6, 0); add_obj(lot, "coffee_cart", 14, 14, 2); add_obj(lot, "bistro_set", 17, 14, 0); add_obj(lot, "trash", 13, 10, 0)
		room(lot, 19, 11, 23, 15, 14, 3); door(lot, false, 19, 13); add_obj(lot, "toilet", 22, 11, 0); add_obj(lot, "sink_bath", 20, 11, 0); add_obj(lot, "toilet", 22, 13, 3)
		return
	var SS = {"gym": [7, 13], "club": [9, 16], "cafe": [16, 21], "shop": [8, 7], "library": [4, 18], "lounge": [9, 2]}
	var S2: Array = SS.get(type, [1, 1])
	room(lot, 2, 2, W - 2, H - 4, S2[0], S2[1])
	door(lot, true, W / 2, H - 4); door(lot, true, W / 2 - 1, H - 4)
	for x in range(4, W - 3, 4):
		if absf(x - W / 2.0) > 2: win(lot, true, x, H - 4)
	paint_floor(lot, W / 2 - 1, H - 3, W / 2, H - 1, 9)
	var bath = func(x0: int):
		room(lot, x0, 2, x0 + 3, 6, 15, 3); door(lot, true, x0 + 1, 6); add_obj(lot, "toilet", x0, 2, 0); add_obj(lot, "sink_bath", x0 + 2, 2, 0); add_obj(lot, "shower", x0 + 2, 4, 3)
	match type:
		"gym":
			bath.call(2)
			for i in 4: add_obj(lot, "treadmill", 7 + i * 2, 2, 0, i % 2)
			add_obj(lot, "weights", 15, 2, 0); add_obj(lot, "weights", 17, 2, 0); add_obj(lot, "bike", 19, 2, 0); add_obj(lot, "bike", 20, 2, 0)
			add_obj(lot, "punching_bag", 4, 9, 0); add_obj(lot, "punching_bag", 6, 9, 0); add_obj(lot, "pullup", 8, 9, 0)
			for i in 3: add_obj(lot, "yoga_mat", 14 + i * 2, 8, 0, i)
			add_obj(lot, "juice_bar", 4, 12, 2); add_obj(lot, "stool_bar", 4, 11, 0, 1); add_obj(lot, "stool_bar", 5, 11, 0, 1); add_obj(lot, "locker", 20, 9, 3); add_obj(lot, "locker", 20, 10, 3); add_obj(lot, "vending", 20, 12, 3); add_obj(lot, "plant_big", 10, 12, 0); add_obj(lot, "lamp_floor", 12, 12, 0); add_obj(lot, "tv_big", 10, 6, 0)
		"club":
			bath.call(2)
			add_obj(lot, "dance_floor", 9, 6, 0); add_obj(lot, "dance_floor", 11, 6, 0); add_obj(lot, "dance_floor", 9, 8, 0); add_obj(lot, "dance_floor", 11, 8, 0)
			add_obj(lot, "dj_booth", 10, 3, 0, 0); add_obj(lot, "bar", 16, 3, 0, 1); add_obj(lot, "stool_bar", 16, 5, 2); add_obj(lot, "stool_bar", 17, 5, 2)
			add_obj(lot, "bar", 4, 9, 1, 1); add_obj(lot, "sofa_lux", 16, 12, 2, 0); add_obj(lot, "sofa_lux", 19, 8, 3, 0); add_obj(lot, "coffee_round", 17, 10, 0); add_obj(lot, "pool_table", 6, 12, 0, 1); add_obj(lot, "dartboard", 2, 11, 1); add_obj(lot, "dartboard", 2, 12, 1)
			for c in [[7, 2, 0], [13, 2, 0], [19, 2, 0], [21, 6, 3], [2, 7, 1]]: add_obj(lot, "chandelier", c[0], c[1], c[2], G.rint(0, 1))
			add_obj(lot, "mic", 14, 4, 0)
		"cafe":
			bath.call(18)
			add_obj(lot, "counter", 3, 3, 0, 1); add_obj(lot, "counter", 4, 3, 0, 1); add_obj(lot, "counter", 5, 3, 0, 1); add_obj(lot, "register", 4, 3, 0); add_obj(lot, "coffee_maker", 6, 3, 0, 0); add_obj(lot, "coffee_cart", 8, 3, 0)
			for p in [[4, 7], [8, 7], [12, 7], [4, 11], [8, 11]]:
				add_obj(lot, "round_table", p[0], p[1], 0); add_obj(lot, "chair_dining", p[0], p[1] - 1, 0, 1); add_obj(lot, "chair_dining", p[0], p[1] + 1, 2, 1); add_obj(lot, "chair_dining", p[0] - 1, p[1], 1, 1)
			add_obj(lot, "sofa", 14, 12, 2, 2); add_obj(lot, "coffee_round", 14, 11, 0); add_obj(lot, "bookcase", 21, 8, 3); add_obj(lot, "bookshelf", 21, 9, 3); add_obj(lot, "piano", 15, 3, 0); add_obj(lot, "mic", 12, 3, 0); add_obj(lot, "plant_big", 21, 12, 0); add_obj(lot, "lamp_floor", 17, 12, 0)
		"shop":
			for i in 4: add_obj(lot, "clothes_rack", 4 + i * 4, 5, 0, i % 2)
			for i in 3: add_obj(lot, "clothes_rack", 6 + i * 4, 9, 2, (i + 1) % 2)
			add_obj(lot, "counter", 18, 11, 3, 0); add_obj(lot, "counter", 18, 12, 3, 0); add_obj(lot, "register", 18, 12, 3); add_obj(lot, "mirror_wall", 2, 6, 1); add_obj(lot, "mirror_wall", 2, 8, 1); add_obj(lot, "wardrobe", 20, 2, 0, 1)
			add_obj(lot, "sofa", 3, 11, 1, 2); add_obj(lot, "plant_big", 21, 4, 0); add_obj(lot, "plant_big", 3, 3, 0); add_obj(lot, "sculpture", 12, 12, 0); add_obj(lot, "lamp_floor", 5, 13, 0)
		"library":
			bath.call(18)
			for i in 5: add_obj(lot, "bookcase" if i % 2 else "bookshelf", 3 + i, 2, 0, 0)
			for i in 4: add_obj(lot, "bookshelf", 9 + i, 2, 0, 2)
			add_obj(lot, "computer", 3, 6, 0); add_obj(lot, "computer", 6, 6, 0); add_obj(lot, "desk", 10, 6, 0); add_obj(lot, "desk", 13, 6, 0); add_obj(lot, "chess", 4, 11, 0); add_obj(lot, "chess", 7, 11, 0)
			add_obj(lot, "chair_arm", 12, 11, 2, 1); add_obj(lot, "chair_arm", 14, 11, 2, 2); add_obj(lot, "table_small", 13, 11, 0); add_obj(lot, "book_return", 18, 8, 3); add_obj(lot, "lamp_floor", 16, 12, 0); add_obj(lot, "grand_clock", 16, 2, 0); add_obj(lot, "plant_big", 21, 12, 0); add_obj(lot, "rug", 12, 9, 0, 1)
		"lounge":
			bath.call(18)
			add_obj(lot, "bar", 4, 3, 0, 0); add_obj(lot, "bar", 8, 3, 0, 2)
			for i in 4: add_obj(lot, "stool_bar", 4 + i, 5, 2, 1)
			add_obj(lot, "pool_table", 12, 8, 0, 0); add_obj(lot, "dartboard", 12, 2, 0); add_obj(lot, "piano", 14, 3, 0, 1); add_obj(lot, "sofa", 4, 11, 0, 3); add_obj(lot, "coffee_round", 4, 12, 0); add_obj(lot, "chair_arm", 6, 12, 3, 0)
			add_obj(lot, "fireplace", 7, 8, 1, 1); add_obj(lot, "tv_big", 19, 10, 3, 0); add_obj(lot, "sofa", 17, 10, 1, 1); add_obj(lot, "lamp_floor", 3, 9, 0); add_obj(lot, "plant_big", 10, 12, 0); add_obj(lot, "chandelier", 6, 2, 0, 0)
	add_obj(lot, "plant_pot", W / 2 - 3, H - 2, 0); add_obj(lot, "plant_pot", W / 2 + 2, H - 2, 0); add_obj(lot, "lamp_post", 1, H - 2, 0); add_obj(lot, "lamp_post", W - 2, H - 2, 0); add_obj(lot, "tree", 0, 0, 0); add_obj(lot, "tree", W - 1, 0, 0, 1)
