class_name BuyBuild
extends Control
## Buy mode (catalog with rendered thumbnails, place/rotate/recolor/move/sell) and Build mode (rooms, walls, floors, wallpaper,
## doors, windows, delete, sledgehammer). One-finger drags place/draw; two fingers move the camera.

var hud: Hud
var mode := ""
var buy_cat := "seating"
var tool := "room"
var wall_style := 1
var floor_style := 1
var placing = null      # {o, existing, err}
var bar: PanelContainer
var place_bar: PanelContainer
var hint: Label
var hint_box: PanelContainer
var _drag_a = null
var _drag_b = null
var _drag_ghost = null

func _ready() -> void:
	set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT); mouse_filter = Control.MOUSE_FILTER_IGNORE
	var rig := Game.I.rig
	rig.drag_started.connect(_drag_start); rig.dragged.connect(_drag_move); rig.drag_ended.connect(_drag_end)

func open(m: String) -> void:
	mode = m; visible = true
	_render()

func close() -> void:
	cancel_place(); Game.I.world.preview(null); visible = false; mode = ""
	if bar: bar.queue_free(); bar = null
	if hint_box: hint_box.queue_free(); hint_box = null; hint = null

func _lot() -> Dictionary: return Game.I.world.lot
func _hh(): return G.hh_by_id(G.S.activeHH)

func _render() -> void:
	if bar: bar.queue_free()
	bar = PanelContainer.new(); bar.set_anchors_preset(Control.PRESET_BOTTOM_WIDE); bar.offset_left = 12; bar.offset_right = -96; bar.offset_top = -244 if mode == "buy" else -222; bar.offset_bottom = -10  # clear of the camera column and the Done tile (right)
	add_child(bar)
	var v := UIK.vbox([], 6); bar.add_child(v)
	var tabs := HBoxContainer.new(); tabs.add_theme_constant_override("separation", 4)
	var tsc := UIK.scroll(tabs, true, false); tsc.custom_minimum_size.y = 48; v.add_child(tsc)
	if mode == "buy":
		for c in D.CATS:
			if c[0] == "venue" and _lot().get("type", "home") == "home" and false: continue
			var b := UIK.btn(c[1], func(): buy_cat = c[0]; _render(), "Sel" if buy_cat == c[0] else ""); b.tooltip_text = c[2]; b.custom_minimum_size = Vector2(52, 42); tabs.add_child(b)
		var title := UIK.lbl("", "Bold"); for c in D.CATS: if c[0] == buy_cat: title.text = "  " + c[2]
		tabs.add_child(title)
		var row := HBoxContainer.new(); row.add_theme_constant_override("separation", 8)
		var sc := UIK.scroll(row, true, false); sc.custom_minimum_size.y = 140; v.add_child(sc)
		for k in D.OBJ:
			var d: Dictionary = D.OBJ[k]
			if d.get("cat") != buy_cat: continue
			row.add_child(_card(k, d))
		_hint("Buy Mode — tap an item, then tap the floor to place it. Tap placed objects to move or sell.")
	else:
		for t in [["room", "⬛", "Room"], ["wall", "🧱", "Wall"], ["floor", "🟫", "Floor"], ["wallpaper", "🖌️", "Paint"], ["door", "🚪", "Door"], ["window", "🪟", "Window"], ["delwall", "❌", "Del Wall"], ["delfloor", "🧹", "Del Floor"], ["hammer", "🔨", "Hammer"]]:
			tabs.add_child(UIK.btn("%s %s" % [t[1], t[2]], func(): tool = t[0]; _render(), "Sel" if tool == t[0] else ""))
		var row := HBoxContainer.new(); row.add_theme_constant_override("separation", 6)
		var sc := UIK.scroll(row, true, false); sc.custom_minimum_size.y = 120; v.add_child(sc)
		if tool in ["room", "wall", "wallpaper"]:
			for i in D.WALLS.size():
				var w = D.WALLS[i]
				if w == null: continue
				row.add_child(_swatch(w.name, Color(w.c), wall_style == i, func(): wall_style = i; _render(), _tex_for("wall", i)))
		if tool in ["room", "floor"]:
			for i in range(1, D.FLOORS.size()):
				var f = D.FLOORS[i]
				if f == null: continue
				row.add_child(_swatch("%s §%d" % [f.name, f.price], Color(f.c), floor_style == i, func(): floor_style = i; _render(), _tex_for("floor", i)))
		_hint({"room": "Drag a rectangle to build a room", "wall": "Drag along grid lines to build walls", "floor": "Drag to paint floor", "wallpaper": "Tap a wall to repaint it", "door": "Tap a wall to add/remove a door", "window": "Tap a wall to add/remove a window",
			"delwall": "Drag along walls to delete", "delfloor": "Drag to remove floor", "hammer": "Tap an object to delete it (80% refund)"}[tool] + " · two fingers move the camera")

func _tex_for(kind: String, id: int) -> Texture2D:
	var t = (D.WALL_TEX if kind == "wall" else D.FLOOR_TEX).get(str(id))
	if t == null: return null
	var p := "res://assets/tex/%s_diff.jpg" % t[0]
	return load(p) if ResourceLoader.exists(p) else null

func _swatch(name: String, c: Color, sel: bool, cb: Callable, tex: Texture2D) -> Control:
	var b := Button.new(); b.custom_minimum_size = Vector2(116, 108); b.focus_mode = Control.FOCUS_NONE; b.text = name; b.clip_text = true
	b.vertical_icon_alignment = VERTICAL_ALIGNMENT_TOP; b.icon_alignment = HORIZONTAL_ALIGNMENT_CENTER; b.expand_icon = true; b.add_theme_font_size_override("font_size", 15)
	var sb := UIK.sbox(Color.WHITE, 12, UIK.ACCENT if sel else Color(.92, .85, .88), 3 if sel else 1); sb.content_margin_top = 6; sb.content_margin_left = 6; sb.content_margin_right = 6
	b.add_theme_stylebox_override("normal", sb); b.add_theme_stylebox_override("hover", sb); b.add_theme_stylebox_override("pressed", sb)
	if tex:
		var img := tex.get_image()
		if img: img = img.duplicate(); img.decompress(); img.resize(72, 64); var tint := Image.create(72, 64, false, img.get_format()); b.icon = ImageTexture.create_from_image(img)
		b.add_theme_color_override("icon_normal_color", c.lerp(Color.WHITE, .35)); b.add_theme_color_override("icon_hover_color", c.lerp(Color.WHITE, .35)); b.add_theme_color_override("icon_pressed_color", c)
	else:
		var img := Image.create(72, 64, false, Image.FORMAT_RGB8); img.fill(c); b.icon = ImageTexture.create_from_image(img)
	b.pressed.connect(func(): Sfx.play("click"); cb.call())
	return b

func _card(k: String, d: Dictionary) -> Control:
	var b := Button.new(); b.custom_minimum_size = Vector2(136, 132); b.focus_mode = Control.FOCUS_NONE
	b.text = "%s\n%s" % [str(d.name), G.fmt(d.get("price", 0))]; b.clip_text = true; b.add_theme_font_size_override("font_size", 15)
	b.vertical_icon_alignment = VERTICAL_ALIGNMENT_TOP; b.icon_alignment = HORIZONTAL_ALIGNMENT_CENTER; b.expand_icon = true
	var sb := UIK.sbox(Color.WHITE, 14, Color(.93, .86, .9), 1); sb.content_margin_top = 4; sb.content_margin_left = 4; sb.content_margin_right = 4
	b.add_theme_stylebox_override("normal", sb)
	hud.portraits.thumb_obj(k, 0, b)
	b.pressed.connect(func(): Sfx.play("click"); start_place(k))
	return b

func _hint(t: String) -> void:
	if hint == null:
		hint = UIK.lbl("", "", 16); hint.custom_minimum_size.x = 440; hint.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
		hint.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
		hint_box = UIK.panel(hint, Color(1, .975, .985, .92)); hint_box.mouse_filter = Control.MOUSE_FILTER_IGNORE
		add_child(hint_box); UIK.pin(hint_box, Control.PRESET_CENTER_TOP, Vector2(-60, 12))
	hint.text = t

# ---------------------------------------------------------------- buy
func start_place(type: String, existing = null) -> void:
	var d: Dictionary = D.OBJ[type]; var rig := Game.I.rig; var lp := Game.I.world.lot_root.to_local(rig.target)
	if existing: placing = {"o": existing.duplicate(true), "existing": existing}
	else: placing = {"o": {"id": -1, "type": type, "x": clampi(int(lp.x), 0, _lot().w - d.w), "y": clampi(int(lp.z), 0, _lot().h - d.d), "rot": 0, "v": 0, "state": {}, "users": []}}
	if d.get("wall") and existing == null:
		for r in 4:
			placing.o.rot = r
			if Lots.can_place(_lot(), placing.o) == null: break
	if existing: Game.I.world.obj_nodes[existing.id].visible = false
	_update_ghost(); _place_bar()

func _update_ghost() -> void:
	if placing == null: return
	var ex_id: int = placing.existing.id if placing.get("existing") else -1
	placing.err = Lots.can_place(_lot(), placing.o, ex_id)
	Game.I.world.set_ghost(placing.o, placing.err == null)
	if place_bar: (place_bar.get_meta("err") as Label).text = str(placing.err) if placing.err != null else ("" if placing.get("existing") else G.fmt(D.OBJ[placing.o.type].get("price", 0)))

func _place_bar() -> void:
	if place_bar: place_bar.queue_free()
	var d: Dictionary = D.OBJ[placing.o.type]
	var nv: int = d.get("variants", []).size() if d.has("variants") else d.get("colors", []).size()
	var err := UIK.lbl("", "Small"); err.custom_minimum_size.x = 120
	var h := UIK.hbox([UIK.lbl(str(d.name), "Bold"), err, UIK.btn("⟳", func(): placing.o.rot = (int(placing.o.rot) + 1) % 4; _update_ghost(), "Round")])
	if nv > 1: h.add_child(UIK.btn("🎨", func(): placing.o.v = (int(placing.o.get("v", 0)) + 1) % nv; _update_ghost(), "Round"))
	h.add_child(UIK.btn("✔", commit_place, "Pri"))
	if placing.get("existing"): h.add_child(UIK.btn("💰 Sell", _sell))
	h.add_child(UIK.btn("✕", cancel_place))
	place_bar = UIK.panel(h); place_bar.set_meta("err", err); add_child(place_bar); UIK.pin(place_bar, Control.PRESET_CENTER_TOP, Vector2(0, 46))
	_update_ghost()

func cancel_place() -> void:
	if placing and placing.get("existing") and Game.I.world.obj_nodes.has(placing.existing.id): Game.I.world.obj_nodes[placing.existing.id].visible = true
	placing = null; Game.I.world.clear_ghost()
	if place_bar: place_bar.queue_free(); place_bar = null

func _sell() -> void:
	var o = placing.existing; var d: Dictionary = D.OBJ[o.type]
	Sim.release_obj(o.id); Lots.remove_obj(_lot(), o); Game.I.world.remove_obj(o); _hh().funds += roundi(d.get("price", 0) * .8)
	G.notify("Sold for %s" % G.fmt(d.get("price", 0) * .8), "💰"); Sfx.play("buy")
	placing = null; Game.I.world.clear_ghost(); place_bar.queue_free(); place_bar = null

func commit_place() -> void:
	if placing == null: return
	if placing.err != null: Sfx.play("err"); G.notify(str(placing.err), "🚫"); return
	var lot := _lot(); var d: Dictionary = D.OBJ[placing.o.type]; var h = _hh()
	if placing.get("existing"):
		var ex = placing.existing; Sim.release_obj(ex.id); ex.x = placing.o.x; ex.y = placing.o.y; ex.rot = placing.o.rot; ex.v = placing.o.get("v", 0)
		Lots.rebuild_occ(lot); Game.I.world.add_obj(ex); placing = null; Game.I.world.clear_ghost(); place_bar.queue_free(); place_bar = null; Sfx.play("buy"); return
	if h.funds < d.get("price", 0): Sfx.play("err"); G.notify("Not enough Simoleons!", "💸"); return
	h.funds -= d.get("price", 0)
	var o = Lots.add_obj(lot, placing.o.type, int(placing.o.x), int(placing.o.y), int(placing.o.rot), int(placing.o.get("v", 0)))
	Game.I.world.add_obj(o); Sfx.play("buy")
	for s in G.hhMembers({"hh": G.S.activeHH}):
		G.bump(s, "bought")
		if Sim.has_trait(s, "materialistic"): Sim.add_moodlet(s, "happy", 1, 240, "New Stuff!")
	_update_ghost()

func tap(sp: Vector2, hit: Dictionary) -> void:
	var gp = Game.I.rig.ground_point(sp)
	if mode == "buy":
		if placing:
			if gp == null: return
			var lp: Vector3 = Game.I.world.lot_root.to_local(gp); var dm := Lots.obj_dims(placing.o)
			placing.o.x = int(floor(lp.x - dm[0] / 2.0 + .5)); placing.o.y = int(floor(lp.z - dm[1] / 2.0 + .5)); _update_ghost(); return
		if hit.get("kind") == "obj":
			var o = hit.o; var d := Lots.obj_def(o)
			if d.get("food") or o.type in ["dirty", "puddle"] or (d.get("cat") == "hidden" and o.type != "urn"): return
			start_place(o.type, o)
		return
	# build
	var lot := _lot(); var h = _hh()
	if tool == "hammer":
		if hit.get("kind") == "obj":
			var o = hit.o; Sim.release_obj(o.id); Lots.remove_obj(lot, o); Game.I.world.remove_obj(o); h.funds += roundi(D.OBJ.get(o.type, {}).get("price", 0) * .8); Sfx.play("buy")
		return
	if gp == null or not (tool in ["door", "window", "wallpaper"]): return
	edge_tool(Game.I.world.lot_root.to_local(gp))

## door / window / wallpaper on the wall edge nearest lp (lot-local)
func edge_tool(lp: Vector3) -> void:
	var lot := _lot(); var h = _hh()
	var e := _edge_at(lp)
	var v: int = lot.hW[e.y * lot.w + e.x] if e.h else lot.vW[e.y * (lot.w + 1) + e.x]
	if not Lots.w_style(v): G.notify("Tap on a wall.", "🧱"); return
	if tool == "wallpaper":
		if e.h: Lots.set_h(lot, e.x, e.y, wall_style, Lots.w_open(v))
		else: Lots.set_v(lot, e.x, e.y, wall_style, Lots.w_open(v))
	else:
		var cost: int = D.DOOR_PRICE if tool == "door" else D.WINDOW_PRICE; var want := 1 if tool == "door" else 2
		if Lots.w_open(v) == want:
			if e.h: Lots.set_h(lot, e.x, e.y, Lots.w_style(v), 0)
			else: Lots.set_v(lot, e.x, e.y, Lots.w_style(v), 0)
		else:
			if h.funds < cost: G.notify("Not enough money.", "💸"); return
			h.funds -= cost
			if e.h: Lots.set_h(lot, e.x, e.y, Lots.w_style(v), want)
			else: Lots.set_v(lot, e.x, e.y, Lots.w_style(v), want)
	Lots.rebuild_occ(lot); Game.I.world.rebuild_structure(); Sfx.play("buy")

func _edge_at(lp: Vector3) -> Dictionary:
	var rx := roundi(lp.x); var rz := roundi(lp.z)
	if absf(lp.x - rx) < absf(lp.z - rz): return {"h": false, "x": clampi(rx, 0, _lot().w), "y": clampi(int(floor(lp.z)), 0, _lot().h - 1)}
	return {"h": true, "x": clampi(int(floor(lp.x)), 0, _lot().w - 1), "y": clampi(rz, 0, _lot().h)}

# ---------------------------------------------------------------- drags
func _drag_start(sp: Vector2) -> void:
	var gp = Game.I.rig.ground_point(sp)
	if gp == null: return
	var lp: Vector3 = Game.I.world.lot_root.to_local(gp)
	if mode == "buy" and placing:
		var dm := Lots.obj_dims(placing.o); var cx: float = placing.o.x + dm[0] / 2.0; var cz: float = placing.o.y + dm[1] / 2.0
		if absf(lp.x - cx) < dm[0] / 2.0 + .9 and absf(lp.z - cz) < dm[1] / 2.0 + .9: _drag_ghost = Vector2(lp.x - placing.o.x, lp.z - placing.o.y)
		else: _drag_ghost = null
	elif mode == "build" and tool in ["room", "wall", "floor", "delwall", "delfloor"]: _drag_a = lp; _drag_b = lp

func _drag_move(sp: Vector2, prev: Vector2) -> void:
	var rig := Game.I.rig
	var gp = rig.ground_point(sp)
	if mode == "buy" and placing and _drag_ghost != null and gp != null:
		var lp: Vector3 = Game.I.world.lot_root.to_local(gp)
		var nx := roundi(lp.x - _drag_ghost.x); var ny := roundi(lp.z - _drag_ghost.y)
		if nx != int(placing.o.x) or ny != int(placing.o.y): placing.o.x = nx; placing.o.y = ny; _update_ghost()
		return
	if mode == "build" and _drag_a != null and gp != null:
		_drag_b = Game.I.world.lot_root.to_local(gp); _build_drag(_drag_a, _drag_b, false); return
	# otherwise pan like live mode
	var g0 = rig.ground_point(prev); var g1 = gp
	if g0 != null and g1 != null: rig.target += g0 - g1

func _drag_end(_sp: Vector2) -> void:
	if mode == "build" and _drag_a != null and _drag_b != null: _build_drag(_drag_a, _drag_b, true)
	_drag_a = null; _drag_b = null; _drag_ghost = null

func _build_drag(a: Vector3, b: Vector3, done: bool) -> void:
	var lot := _lot(); var h = _hh(); var segs := []
	if tool in ["room", "floor", "delfloor"]:
		var x0 := int(floor(minf(a.x, b.x))); var x1 := int(floor(maxf(a.x, b.x))); var y0 := int(floor(minf(a.z, b.z))); var y1 := int(floor(maxf(a.z, b.z)))
		if tool == "room":
			var X0 := clampi(x0, 0, lot.w - 1); var X1 := clampi(x1 + 1, 1, lot.w); var Y0 := clampi(y0, 0, lot.h - 1); var Y1 := clampi(y1 + 1, 1, lot.h)
			segs = [{"x": (X0 + X1) / 2.0, "z": Y0, "w": X1 - X0, "d": .14}, {"x": (X0 + X1) / 2.0, "z": Y1, "w": X1 - X0, "d": .14}, {"x": X0, "z": (Y0 + Y1) / 2.0, "w": .14, "d": Y1 - Y0}, {"x": X1, "z": (Y0 + Y1) / 2.0, "w": .14, "d": Y1 - Y0}]
			if done:
				var cost: float = 2 * (X1 - X0 + Y1 - Y0) * D.WALL_PRICE + (X1 - X0) * (Y1 - Y0) * D.FLOORS[floor_style].price
				if h.funds < cost: G.notify("Need %s." % G.fmt(cost), "💸"); Game.I.world.preview(null); return
				h.funds -= cost; Lots.room(lot, X0, Y0, X1, Y1, wall_style, floor_style)
		else:
			segs = [{"x": (x0 + x1 + 1) / 2.0, "z": (y0 + y1 + 1) / 2.0, "w": x1 - x0 + 1, "d": y1 - y0 + 1, "hgt": .05}]
			if done:
				if tool == "floor":
					var cost: float = (x1 - x0 + 1) * (y1 - y0 + 1) * D.FLOORS[floor_style].price
					if h.funds < cost: G.notify("Need %s." % G.fmt(cost), "💸"); Game.I.world.preview(null); return
					h.funds -= cost; Lots.paint_floor(lot, x0, y0, x1, y1, floor_style)
				else: Lots.paint_floor(lot, x0, y0, x1, y1, Lots.NONE)
	else:
		var ax := roundi(a.x); var az := roundi(a.z); var bx := roundi(b.x); var bz := roundi(b.z)
		if absi(bx - ax) >= absi(bz - az):
			var x0 := clampi(mini(ax, bx), 0, lot.w); var x1 := clampi(maxi(ax, bx), 0, lot.w); var y := clampi(az, 0, lot.h)
			segs = [{"x": (x0 + x1) / 2.0, "z": y, "w": maxf(.2, x1 - x0), "d": .14}]
			if done:
				if tool == "wall":
					var cost: float = (x1 - x0) * D.WALL_PRICE
					if h.funds < cost: G.notify("Not enough money.", "💸"); return
					h.funds -= cost; Lots.wall_line(lot, x0, y, x1, y, wall_style)
				else: Lots.wall_line(lot, x0, y, x1, y, 0)
		else:
			var y0 := clampi(mini(az, bz), 0, lot.h); var y1 := clampi(maxi(az, bz), 0, lot.h); var x := clampi(ax, 0, lot.w)
			segs = [{"x": x, "z": (y0 + y1) / 2.0, "w": .14, "d": maxf(.2, y1 - y0)}]
			if done:
				if tool == "wall":
					var cost: float = (y1 - y0) * D.WALL_PRICE
					if h.funds < cost: G.notify("Not enough money.", "💸"); return
					h.funds -= cost; Lots.wall_line(lot, x, y0, x, y1, wall_style)
				else: Lots.wall_line(lot, x, y0, x, y1, 0)
	if done: Game.I.world.preview(null); Lots.rebuild_occ(lot); Game.I.world.rebuild_structure(); Sfx.play("buy")
	else: Game.I.world.preview(segs, Color(1, .4, .4) if tool.begins_with("del") else Color(.4, .75, 1))
