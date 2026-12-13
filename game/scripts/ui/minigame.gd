class_name MiniGame
extends Control
## Activity mini-games. Every game returns a score 0..1 which boosts the running activity (skill gain, need gain, meal quality,
## crop yield, painting value, pay/performance for work shifts, relationship for dates) and gives a mood moodlet.
##   timing  : repair, hoops, darts, pool, workout      (tap when the cursor is in the sweet spot)
##   lanes   : rhythm (piano/guitar/sing/DJ), dance     (falling notes, tap the lane)
##   fish    : wait for a bite, then keep the fish inside the reel zone
##   garden  : tap bugs, weeds and thirsty plants
##   quiz    : homework maths
##   memory  : cards, chess (match pairs)
##   paint   : trace the outline
##   cook    : chop → stir → plate
##   mix     : pour to the line
##   arcade  : catch stars, dodge bombs
##   shift   : sort tasks into the right tray (work)
##   date    : pick the best thing to say

signal finished(kind: String, sim: Dictionary, score: float)

var hud: Hud
var kind := ""
var sim: Dictionary
var extra := {}
var pauses := true
var board: Control
var title_l: Label
var info_l: Label
var bar_time: ProgressBar
var time_left := 0.0
var time_total := 1.0
var st := {}            # per-game state
var score := 0.0
var done := false
var started := false
var diff := 1.0         # 0.6 (skilled) .. 1.2 (novice)
const PANEL := Vector2(760, 430)
const BOARD := Vector2(720, 330)
const SKILL_FOR := {"cook": "cooking", "fish": "fishing", "garden": "gardening", "workout": "fitness", "rhythm": "music", "dance": "dancing", "paint": "painting", "repair": "handiness", "quiz": "logic", "arcade": "gaming", "mix": "mixology", "darts": "", "pool": "", "chess": "logic", "cards": "logic", "hoops": "fitness", "shift": "", "date": "charisma"}

static func create(k: String, s: Dictionary, ex := {}) -> MiniGame:
	var m := MiniGame.new(); m.kind = k; m.sim = s; m.extra = ex; return m

func _ready() -> void:
	set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT); mouse_filter = Control.MOUSE_FILTER_STOP
	var dim := ColorRect.new(); dim.color = Color(.12, .03, .08, .38); dim.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT); dim.mouse_filter = Control.MOUSE_FILTER_IGNORE; add_child(dim)
	var p := PanelContainer.new(); p.custom_minimum_size = PANEL; add_child(p)
	var v := UIK.vbox([], 6); p.add_child(v)
	var n: Array = Hud.MINI_N.get(kind, ["🎮", "Mini-game"])
	title_l = UIK.lbl("%s %s" % n, "Title", 24); info_l = UIK.lbl("", "Small")
	var quit_b := UIK.btn("✕ Skip", quit); var sp := Control.new(); sp.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	v.add_child(UIK.hbox([title_l, sp, quit_b]))
	v.add_child(info_l)
	bar_time = UIK.bar(100, UIK.ACCENT, 8); v.add_child(bar_time)
	board = Control.new(); board.custom_minimum_size = BOARD; board.clip_contents = true; board.mouse_filter = Control.MOUSE_FILTER_STOP
	board.draw.connect(_draw_board); board.gui_input.connect(_board_input); v.add_child(board)
	await get_tree().process_frame
	p.reset_size(); p.position = (get_viewport_rect().size - p.size) / 2; UIK.tween_in(p, .9)
	var sk: String = SKILL_FOR.get(kind, "")
	diff = 1.15 - (G.skill_lvl(sim, sk) * .05 if sk != "" else 0.0)
	_setup()
	started = true

func quit() -> void:
	if done: return
	done = true; finished.emit(kind, sim, -1.0); queue_free()

func _finish(sc: float) -> void:
	if done: return
	done = true; score = clampf(sc, 0, 1)
	var stars := 3 if score >= .8 else (2 if score >= .5 else (1 if score >= .2 else 0))
	Sfx.play("level" if stars >= 2 else "miss")
	var res := UIK.panel(UIK.vbox([UIK.lbl(["Oops!", "Not bad!", "Great job!", "Perfect!"][stars], "Title", 30), UIK.lbl("⭐".repeat(stars) + "☆".repeat(3 - stars), "", 40), UIK.lbl(_result_text(), "Small")], 6))
	board.add_child(res); res.reset_size(); res.position = (BOARD - res.size) / 2; UIK.tween_in(res, .5)
	await get_tree().create_timer(1.6).timeout
	finished.emit(kind, sim, score); queue_free()

func _result_text() -> String:
	match kind:
		"cook": return "Meal quality +%d" % int(score * 3)
		"shift": return "Shift pay ×%.1f" % (.8 + score * .6)
		"date": return "Romance +%d" % int(score * 20)
		"fish": return "Better catches!" if score > .5 else "The fish got away…"
		_: return "Skill gain ×%.1f" % (1.0 + score * 1.5)

static func apply_result(k: String, s: Dictionary, sc: float) -> void:
	if s.get("cur"): s.cur.miniDone = true
	if sc < 0: return
	s._miniBonus = sc; s._skillMul = 1.0 + sc * 1.5; s._rateMul = 1.0 + sc * .5
	if k == "shift": s._shiftMul = .8 + sc * .6; s._shiftPerf = (sc - .5) * 30.0; s._shiftPlayed = true
	if k == "date":
		var t = G.sim_by_id(s.get("dateWith", -1))
		if t == null and s.get("cur") and s.cur.get("target") != null: t = G.sim_by_id(s.cur.target)
		if t: var r := G.rel(s.id, t.id); r.r = clampf(r.get("r", 0) + sc * 20 - 4, -100, 100); r.f = clampf(r.get("f", 0) + sc * 10, -100, 100)
	if sc >= .8: Sim.add_moodlet(s, "confident", 2, 180, "Nailed It!")
	elif sc >= .5: Sim.add_moodlet(s, "happy", 1, 120, "Good Effort")
	elif sc < .2: Sim.add_moodlet(s, "embarrassed", 1, 90, "That Went Badly")
	G.bump(s, "minigames")

# ======================================================================== setup per kind
func _setup() -> void:
	match kind:
		"repair", "hoops", "darts", "pool", "workout": _timing_setup()
		"rhythm", "dance": _lanes_setup()
		"fish": _fish_setup()
		"garden": _garden_setup()
		"quiz": _quiz_setup()
		"cards", "chess": _memory_setup()
		"paint": _paint_setup()
		"cook": _cook_setup()
		"mix": _mix_setup()
		"arcade": _arcade_setup()
		"shift": _shift_setup()
		"date": _date_setup()
		_: _timing_setup()

func _set_time(t: float) -> void: time_left = t; time_total = t

func _process(dt: float) -> void:
	if not started or done: return
	if time_total > 0 and time_left > 0:
		time_left -= dt; bar_time.value = time_left / time_total * 100.0
		if time_left <= 0: _timeout()
	match kind:
		"repair", "hoops", "darts", "pool", "workout": _timing_tick(dt)
		"rhythm", "dance": _lanes_tick(dt)
		"fish": _fish_tick(dt)
		"garden": _garden_tick(dt)
		"quiz", "shift", "date": _choice_tick(dt)
		"paint": pass
		"cook": _cook_tick(dt)
		"mix": _mix_tick(dt)
		"arcade": _arcade_tick(dt)
		"cards", "chess": _memory_tick(dt)
	board.queue_redraw()

func _timeout() -> void:
	match kind:
		"rhythm", "dance": _finish(st.hit / maxf(st.total, 1))
		"fish": _finish(st.caught_q)
		"garden": _finish(st.good / maxf(st.spawned, 1))
		"paint": _paint_score()
		"arcade": _finish(clampf(st.pts / 18.0, 0, 1))
		"cards", "chess": _finish(st.pairs / float(st.n) * .6)
		"cook": _cook_next(st.get("stage_score", 0.0))
		"quiz", "shift", "date": _choice_answer(-1)
		_: _finish(_avg(st.get("hits", [])))

func _avg(a: Array) -> float:
	if a.is_empty(): return 0.0
	var t := 0.0
	for x in a: t += x
	return t / a.size()

func _tap_pos(e: InputEvent) -> Variant:
	if e is InputEventScreenTouch and e.pressed: return e.position
	if e is InputEventMouseButton and e.pressed and e.button_index == MOUSE_BUTTON_LEFT and not DisplayServer.is_touchscreen_available(): return e.position
	return null
func _release(e: InputEvent) -> bool:
	return (e is InputEventScreenTouch and not e.pressed) or (e is InputEventMouseButton and not e.pressed and e.button_index == MOUSE_BUTTON_LEFT and not DisplayServer.is_touchscreen_available())
func _drag_pos(e: InputEvent) -> Variant:
	if e is InputEventScreenDrag: return e.position
	if e is InputEventMouseMotion and e.button_mask & MOUSE_BUTTON_MASK_LEFT and not DisplayServer.is_touchscreen_available(): return e.position
	return null

func _board_input(e: InputEvent) -> void:
	if not started or done: return
	var p = _tap_pos(e)
	match kind:
		"repair", "hoops", "darts", "pool", "workout": if p != null: _timing_tap()
		"rhythm", "dance": if p != null: _lanes_tap(p)
		"fish":
			if p != null: _fish_press(true)
			elif _release(e): _fish_press(false)
		"garden": if p != null: _garden_tap(p)
		"quiz", "shift", "date": if p != null: _choice_tap(p)
		"cards", "chess": if p != null: _memory_tap(p)
		"paint":
			var d = _drag_pos(e)
			if p != null: st.strokes.append([p]); st.drawing = true
			elif d != null and st.drawing: st.strokes[-1].append(d)
			elif _release(e): st.drawing = false
		"cook": _cook_input(e, p)
		"mix":
			if p != null: st.pouring = true
			elif _release(e): _mix_release()
		"arcade":
			var d = _drag_pos(e)
			if p != null: st.px = p.x
			elif d != null: st.px = d.x

# ---------- drawing helpers ----------
func _emoji(pos: Vector2, e: String, size := 40, col := Color.WHITE) -> void:
	var f: Font = UIK.font
	var w := f.get_string_size(e, HORIZONTAL_ALIGNMENT_LEFT, -1, size).x
	board.draw_string(f, pos - Vector2(w / 2, -size * .35), e, HORIZONTAL_ALIGNMENT_LEFT, -1, size, col)
func _text(pos: Vector2, t: String, size := 18, col := UIK.INK) -> void:
	var f: Font = UIK.font_bold
	var w := f.get_string_size(t, HORIZONTAL_ALIGNMENT_LEFT, -1, size).x
	board.draw_string(f, pos - Vector2(w / 2, -size * .35), t, HORIZONTAL_ALIGNMENT_LEFT, -1, size, col)
func _rrect(r: Rect2, c: Color, rad := 12.0) -> void:
	var sb := UIK.sbox(c, int(rad)); board.draw_style_box(sb, r)

func _draw_board() -> void:
	_rrect(Rect2(Vector2.ZERO, BOARD), Color("#fff6f9"), 16)
	if not started: return  # state is created by _setup() a frame after the board first draws
	match kind:
		"repair", "hoops", "darts", "pool", "workout": _timing_draw()
		"rhythm", "dance": _lanes_draw()
		"fish": _fish_draw()
		"garden": _garden_draw()
		"quiz", "shift", "date": _choice_draw()
		"cards", "chess": _memory_draw()
		"paint": _paint_draw()
		"cook": _cook_draw()
		"mix": _mix_draw()
		"arcade": _arcade_draw()

# ======================================================================== TIMING
const TIMING_ICON := {"repair": ["🔧", "Tap when the wrench is in the green to tighten each bolt!"], "hoops": ["🏀", "Tap at the perfect power to sink the shot!"], "darts": ["🎯", "Tap when the dart lines up with the bullseye!"], "pool": ["🎱", "Tap at the right cue power!"], "workout": ["🏋️", "Tap at the top of each rep!"]}
func _timing_setup() -> void:
	var ic: Array = TIMING_ICON.get(kind, ["⏱", "Tap in the green zone!"])
	info_l.text = ic[1]
	st = {"pos": 0.0, "dir": 1.0, "speed": .75 * diff, "zone": randf_range(.25, .75), "zw": .22 / diff, "round": 0, "rounds": 6, "hits": [], "flash": 0.0, "fx": ""}
	_set_time(0)
func _timing_tick(dt: float) -> void:
	st.pos += st.dir * st.speed * dt
	if st.pos > 1: st.pos = 1; st.dir = -1
	if st.pos < 0: st.pos = 0; st.dir = 1
	st.flash = maxf(0, st.flash - dt)
func _timing_tap() -> void:
	var dd: float = absf(st.pos - st.zone) / (st.zw / 2)
	var q := clampf(1.0 - dd * .7, 0, 1) if dd <= 1.0 else 0.0
	st.hits.append(q); st.flash = .5; st.fx = "Perfect!" if q > .8 else ("Good" if q > .4 else ("OK" if q > 0 else "Miss"))
	Sfx.play("good" if q > .4 else "miss", 1.0 + q * .3)
	st.round += 1
	if st.round >= st.rounds: _finish(_avg(st.hits)); return
	st.zone = randf_range(.2, .8); st.zw = maxf(.08, st.zw * .9); st.speed *= 1.08
func _timing_draw() -> void:
	var ic: String = TIMING_ICON.get(kind, ["⏱"])[0]
	var r := Rect2(60, 200, 600, 36)
	_rrect(r, Color("#f0dbe4"), 18)
	_rrect(Rect2(r.position.x + (st.zone - st.zw / 2) * r.size.x, r.position.y, st.zw * r.size.x, r.size.y), Color("#7be0a5"), 18)
	_rrect(Rect2(r.position.x + (st.zone - st.zw / 8) * r.size.x, r.position.y, st.zw / 4 * r.size.x, r.size.y), Color("#2fbf71"), 18)
	var cx: float = r.position.x + st.pos * r.size.x
	board.draw_line(Vector2(cx, r.position.y - 10), Vector2(cx, r.end.y + 10), UIK.INK, 4)
	_emoji(Vector2(cx, 150), ic, 54)
	for i in st.rounds: _emoji(Vector2(260 + i * 40, 290), "⭐" if i < st.hits.size() and st.hits[i] > .4 else ("✖" if i < st.hits.size() else "○"), 22, Color.WHITE if i < st.hits.size() else Color(.6, .5, .55))
	if st.flash > 0: _text(Vector2(360, 70), st.fx, 34, UIK.ACCENT)

# ======================================================================== LANES (rhythm / dance)
func _lanes_setup() -> void:
	var a: String = str(sim.get("cur", {}).get("id", "")) if sim.get("cur") else ""
	var ic := "🎹"
	if "guitar" in a or "violin" in a: ic = "🎸"
	elif "sing" in a or "mic" in a: ic = "🎤"
	elif "dj" in a: ic = "🎧"
	elif "drum" in a: ic = "🥁"
	if kind == "dance": ic = "💃"
	title_l.text = "%s %s" % [ic, "Dance Off" if kind == "dance" else "Play Along"]
	info_l.text = "Tap each lane as the notes reach the line!"
	st = {"notes": [], "t": 0.0, "next": .8, "hit": 0.0, "total": 0, "fx": [], "bpm": 100.0 + randf() * 30, "lane_flash": [0.0, 0.0, 0.0, 0.0], "combo": 0, "icon": ic}
	_set_time(22.0)
func _lanes_tick(dt: float) -> void:
	st.t += dt
	var beat: float = 60.0 / st.bpm
	if st.t >= st.next:
		var lane := randi() % 4
		st.notes.append({"lane": lane, "y": -20.0}); st.total += 1
		if randf() < .25 / diff: var l2 := (lane + 1 + randi() % 3) % 4; st.notes.append({"lane": l2, "y": -20.0}); st.total += 1
		st.next += beat * ([1, 1, 2, .5][randi() % 4] if diff < 1.0 else [1, 2, 2][randi() % 3])
	var speed := 230.0 / diff
	for n in st.notes: n.y += speed * dt
	for n in st.notes.duplicate():
		if n.y > 300: st.notes.erase(n); st.combo = 0; st.fx.append({"t": .4, "txt": "Miss", "lane": n.lane})
	for f in st.fx: f.t -= dt
	st.fx = st.fx.filter(func(f): return f.t > 0)
	for i in 4: st.lane_flash[i] = maxf(0, st.lane_flash[i] - dt * 4)
func _lanes_tap(p: Vector2) -> void:
	var lane := clampi(int(p.x / (BOARD.x / 4)), 0, 3); st.lane_flash[lane] = 1.0
	var best = null; var bd := 999.0
	for n in st.notes:
		if n.lane == lane and absf(n.y - 260) < bd: bd = absf(n.y - 260); best = n
	if best and bd < 46:
		var q := 1.0 if bd < 16 else .6
		st.hit += q; st.combo += 1; st.notes.erase(best); st.fx.append({"t": .4, "txt": "Perfect" if q == 1.0 else "Good", "lane": lane})
		Sfx.play("tick", [1.0, 1.12, 1.26, 1.5][lane])
	else: st.combo = 0
func _lanes_draw() -> void:
	var cols := [Color("#ff6fa8"), Color("#b98cff"), Color("#5ec8ff"), Color("#ffc857")]
	var arrows := ["⬅️", "⬇️", "⬆️", "➡️"]
	var lw := BOARD.x / 4
	for i in 4:
		_rrect(Rect2(i * lw + 6, 6, lw - 12, BOARD.y - 12), Color(cols[i], .1 + st.lane_flash[i] * .25), 14)
		board.draw_circle(Vector2(i * lw + lw / 2, 260), 28, Color(cols[i], .35))
		if kind == "dance": _emoji(Vector2(i * lw + lw / 2, 260), arrows[i], 26)
	board.draw_line(Vector2(0, 260), Vector2(BOARD.x, 260), Color(UIK.INK, .25), 2)
	for n in st.notes:
		var c: Vector2 = Vector2(n.lane * lw + lw / 2, n.y)
		board.draw_circle(c, 22, cols[n.lane]); board.draw_circle(c, 14, Color.WHITE.lerp(cols[n.lane], .4))
		if kind == "dance": _emoji(c, arrows[n.lane], 20)
		else: _text(c, "♪", 22, Color.WHITE)
	for f in st.fx: _text(Vector2(f.lane * lw + lw / 2, 220 - (0.4 - f.t) * 60), f.txt, 18, UIK.ACCENT if f.txt != "Miss" else Color(.6, .5, .55))
	_emoji(Vector2(BOARD.x - 40, 36), st.icon, 34)
	if st.combo > 2: _text(Vector2(70, 30), "Combo ×%d" % st.combo, 18, UIK.ACCENT)

# ======================================================================== FISH
func _fish_setup() -> void:
	info_l.text = "Wait for a bite, tap fast, then hold to keep the fish in the green zone!"
	st = {"phase": "wait", "t": randf_range(1.2, 3.0), "casts": 0, "caught": 0, "caught_q": 0.0, "fish_y": .5, "fish_v": 0.0, "zone_y": .5, "zone_v": 0.0, "hold": false, "prog": .3, "msg": "", "msg_t": 0.0, "fish": "🐟"}
	_set_time(35.0)
func _fish_press(down: bool) -> void:
	if st.phase == "wait": st.msg = "Too early!"; st.msg_t = .8; st.t = randf_range(1.0, 2.5); Sfx.play("miss"); return
	if st.phase == "bite" and down:
		st.phase = "reel"; st.prog = .3; st.fish_y = .5; st.zone_y = .5; st.fish = G.choice(["🐟", "🐠", "🐡", "🦈", "🦑", "🐙"]); Sfx.play("good"); return
	if st.phase == "reel": st.hold = down
func _fish_tick(dt: float) -> void:
	st.msg_t -= dt
	match st.phase:
		"wait":
			st.t -= dt
			if st.t <= 0: st.phase = "bite"; st.t = .9 / diff; Sfx.play("pop")
		"bite":
			st.t -= dt
			if st.t <= 0: st.phase = "wait"; st.t = randf_range(1.2, 3.0); st.msg = "It got away!"; st.msg_t = 1.0; Sfx.play("miss")
		"reel":
			st.fish_v += randf_range(-3.5, 3.5) * diff * dt * 4; st.fish_v *= .96; st.fish_y = clampf(st.fish_y + st.fish_v * dt, .05, .95)
			if st.fish_y <= .05 or st.fish_y >= .95: st.fish_v *= -.6
			st.zone_v += (2.6 if st.hold else -2.2) * dt; st.zone_v = clampf(st.zone_v, -1.2, 1.2); st.zone_y = clampf(st.zone_y + st.zone_v * dt, .1, .9)
			if st.zone_y <= .1 or st.zone_y >= .9: st.zone_v = 0
			var inz: bool = absf(st.fish_y - st.zone_y) < .14 / diff
			st.prog = clampf(st.prog + (.32 if inz else -.22) * dt, 0, 1)
			if st.prog >= 1:
				st.caught += 1; st.caught_q = minf(1.0, st.caught_q + .55); st.phase = "wait"; st.t = randf_range(1.0, 2.2); st.msg = "Caught a %s!" % st.fish; st.msg_t = 1.4; Sfx.play("level")
				if st.caught >= 2: _finish(st.caught_q)
			elif st.prog <= 0: st.phase = "wait"; st.t = randf_range(1.0, 2.2); st.msg = "It got away…"; st.msg_t = 1.2; Sfx.play("miss")
func _fish_draw() -> void:
	_rrect(Rect2(10, 120, 500, 200), Color("#9fd8f0"), 14)
	for i in 6: board.draw_arc(Vector2(80 + i * 80, 140), 26, PI * 1.1, PI * 1.9, 12, Color(1, 1, 1, .6), 2)
	var bob := Vector2(260, 150 + sin(Time.get_ticks_msec() * .006) * 4 + (10.0 if st.phase == "bite" else 0.0))
	board.draw_line(Vector2(140, 20), bob, Color(.3, .3, .3), 1.5)
	_emoji(Vector2(110, 40), "🎣", 54)
	board.draw_circle(bob, 9, Color("#ff4f6b")); board.draw_circle(bob + Vector2(0, 5), 9, Color.WHITE)
	if st.phase == "bite": _text(bob + Vector2(0, -40), "❗", 40)
	# reel meter
	var mr := Rect2(560, 20, 60, 290)
	_rrect(mr, Color("#e9e1d3"), 14)
	if st.phase == "reel":
		var zh := 290 * .28 / diff
		_rrect(Rect2(mr.position.x + 4, mr.position.y + (1 - st.zone_y) * 290 - zh / 2, 52, zh), Color("#7be0a5", .9), 10)
		_emoji(Vector2(mr.position.x + 30, mr.position.y + (1 - st.fish_y) * 290), st.fish, 30)
		_rrect(Rect2(640, 20 + 290 * (1 - st.prog), 22, 290 * st.prog), Color("#ffb74d"), 8)
		_text(Vector2(300, 60), "Hold to raise the zone!", 18)
	elif st.phase == "wait": _text(Vector2(300, 60), "Waiting for a bite…", 18, UIK.SOFT)
	if st.msg_t > 0: _text(Vector2(260, 100), st.msg, 24, UIK.ACCENT)
	_text(Vector2(80, 300), "Caught: %d" % st.caught, 16)

# ======================================================================== GARDEN
func _garden_setup() -> void:
	info_l.text = "Tap bugs 🐛, pull weeds 🌿 and water thirsty plants 💧 before they cause trouble!"
	st = {"cells": [], "t": .5, "spawned": 0, "good": 0.0, "fx": []}
	for i in 12: st.cells.append({"ev": "", "t": 0.0, "plant": G.choice(["🌱", "🌷", "🥕", "🍅", "🌻", "🥬"])})
	_set_time(20.0)
func _garden_tick(dt: float) -> void:
	st.t -= dt
	if st.t <= 0:
		st.t = randf_range(.35, .8) * diff
		var free: Array = range(12).filter(func(i): return st.cells[i].ev == "")
		if free.size(): var c = st.cells[G.choice(free)]; c.ev = G.choice(["🐛", "🌿", "💧", "🐌"]); c.t = 1.8 / diff; st.spawned += 1
	for c in st.cells:
		if c.ev != "":
			c.t -= dt
			if c.t <= 0: c.ev = ""; Sfx.play("miss")
	for f in st.fx: f.t -= dt
	st.fx = st.fx.filter(func(f): return f.t > 0)
func _cell_rect(i: int) -> Rect2: return Rect2(30 + (i % 6) * 112, 30 + (i / 6) * 140, 100, 128)
func _garden_tap(p: Vector2) -> void:
	for i in 12:
		if _cell_rect(i).has_point(p):
			var c = st.cells[i]
			if c.ev != "": st.good += 1; st.fx.append({"p": _cell_rect(i).get_center(), "t": .5, "e": "✨"}); c.ev = ""; Sfx.play("good", 1.0 + randf() * .3)
			return
func _garden_draw() -> void:
	for i in 12:
		var r := _cell_rect(i); var c = st.cells[i]
		_rrect(r, Color("#8b5e3c"), 14); _rrect(r.grow(-6), Color("#a87650"), 10)
		_emoji(r.get_center() + Vector2(0, 14), c.plant, 44)
		if c.ev != "":
			board.draw_circle(r.position + Vector2(78, 24), 22, Color(1, 1, 1, .85)); _emoji(r.position + Vector2(78, 24), c.ev, 30)
	for f in st.fx: _emoji(f.p + Vector2(0, -40 * (0.5 - f.t)), f.e, 36)

# ======================================================================== CHOICE games (quiz / shift / date)
func _quiz_setup() -> void:
	info_l.text = "Answer the homework questions before time runs out!"
	st = {"qs": [], "i": 0, "right": 0, "fb": 0.0, "fb_ok": false}
	var teen: bool = sim.age != "child"
	for k in 6:
		var a := randi_range(2, 12 if not teen else 20); var b := randi_range(2, 12); var q := ""; var ans := 0
		match randi() % (4 if teen else 2):
			0: q = "%d + %d" % [a, b]; ans = a + b
			1: a = maxi(a, b); q = "%d − %d" % [a + b, b]; ans = a
			2: q = "%d × %d" % [a, b]; ans = a * b
			3: q = "x + %d = %d,  x = ?" % [b, a + b]; ans = a
		var opts := [ans]
		while opts.size() < 4:
			var w: int = ans + randi_range(-6, 6)
			if w != ans and not opts.has(w) and w >= 0: opts.append(w)
		opts.shuffle()
		st.qs.append({"q": q, "opts": opts.map(func(x): return str(x)), "good": opts.find(ans)})
	_set_time(9.0 * diff + 2)
func _shift_setup() -> void:
	var c: Dictionary = D.CAREERS.get(sim.get("job", {}).get("id", "") if sim.get("job") else "", {})
	title_l.text = "%s Work Shift" % c.get("i", "💼")
	info_l.text = "Sort each task into the right tray — fast!"
	var sets := [["📧", "📊", "📞"], ["🍔", "🍕", "🥗"], ["🐛", "💾", "🔒"], ["🩺", "💊", "🧪"], ["🎨", "📷", "🎬"], ["📦", "📮", "🧾"]]
	var bins: Array = sets[abs(hash(c.get("n", "x"))) % sets.size()]
	st = {"qs": [], "i": 0, "right": 0, "fb": 0.0, "fb_ok": false, "bins": bins}
	for k in 12: var g := randi() % 3; st.qs.append({"q": bins[g], "opts": bins, "good": g, "emoji": true})
	_set_time(3.0 * diff + .5)
func _date_setup() -> void:
	var t = G.sim_by_id(extra.get("target", sim.get("dateWith", -1)))
	title_l.text = "💞 Date with %s" % (t.first if t else "your date")
	info_l.text = "Pick the best thing to say."
	var lines := [
		["I love trying new restaurants!", ["Me too! Let's find a new place together.", "Food is food.", "I only eat cereal."]],
		["What do you do for fun?", ["I'd love to hear yours first — then I'll tell you mine!", "Work, mostly.", "Why do you care?"]],
		["I just got back from a trip.", ["Ooh, where did you go? Tell me everything!", "Cool.", "I hate traveling."]],
		["Do you like music?", ["Absolutely — want to go dancing sometime?", "Sometimes.", "Music is noise."]],
		["I'm a little nervous…", ["Honestly, so am I. You look amazing.", "Why?", "You should be."]],
		["What's your dream?", ["To build a life full of love and adventure. Yours?", "To nap more.", "Dreams are silly."]],
		["I adopted a puppy!", ["No way! I need pictures right now!", "Dogs are messy.", "Okay."]],
	]
	lines.shuffle()
	st = {"qs": [], "i": 0, "right": 0, "fb": 0.0, "fb_ok": false, "who": t}
	for l in lines.slice(0, 5):
		var opts: Array = l[1].duplicate(); var good: String = opts[0]; opts.shuffle()
		st.qs.append({"q": l[0], "opts": opts, "good": opts.find(good), "mid": opts.find(l[1][1])})
	_set_time(10.0)
func _choice_rects() -> Array:
	var n: int = st.qs[st.i].opts.size(); var out := []
	var long: bool = kind == "date"
	for i in n:
		if long: out.append(Rect2(40, 120 + i * 66, 640, 56))
		else: out.append(Rect2(40 + i * (640.0 / n), 190, 640.0 / n - 16, 110))
	return out
func _choice_tick(dt: float) -> void: st.fb = maxf(0, st.fb - dt)
func _choice_tap(p: Vector2) -> void:
	if st.fb > 0: return
	var rs := _choice_rects()
	for i in rs.size(): if rs[i].has_point(p): _choice_answer(i); return
func _choice_answer(i: int) -> void:
	var q: Dictionary = st.qs[st.i]
	var ok: bool = i == q.good
	if ok: st.right += 1.0
	elif kind == "date" and i == q.get("mid", -2): st.right += .4
	st.fb = .45; st.fb_ok = ok; Sfx.play("good" if ok else "miss")
	st.i += 1
	if st.i >= st.qs.size(): _finish(st.right / float(st.qs.size())); return
	_set_time({"quiz": 9.0 * diff + 2, "shift": 3.0 * diff + .5, "date": 10.0}[kind])
func _choice_draw() -> void:
	if st.i >= st.qs.size(): return
	var q: Dictionary = st.qs[st.i]
	if q.get("emoji"): _emoji(Vector2(360, 80), q.q, 70)
	elif kind == "date":
		_rrect(Rect2(40, 20, 640, 76), Color("#ffe3ee"), 18); _text(Vector2(360, 58), "“%s”" % q.q, 20)
	else: _text(Vector2(360, 90), q.q, 40)
	var rs := _choice_rects()
	for i in rs.size():
		_rrect(rs[i], Color.WHITE, 16); board.draw_style_box(UIK.sbox(Color(0, 0, 0, 0), 16, Color("#f0c9d8"), 2), rs[i])
		if q.get("emoji"): _emoji(rs[i].get_center(), q.opts[i], 52)
		else: _text(rs[i].get_center(), q.opts[i], 17 if kind == "date" else 30)
	_text(Vector2(640, 20), "%d/%d" % [st.i + 1, st.qs.size()], 14, UIK.SOFT)
	if st.fb > 0: _emoji(Vector2(360, 160), "✅" if st.fb_ok else "❌", 60)

# ======================================================================== MEMORY
func _memory_setup() -> void:
	info_l.text = "Match all the pairs!" if kind == "cards" else "Match the chess pieces — sharpen that logic!"
	var sym: Array = ["♠️", "♥️", "♦️", "♣️", "🃏", "👑"] if kind == "cards" else ["♔", "♕", "♖", "♗", "♘", "♙"]
	var deck: Array = sym + sym; deck.shuffle()
	st = {"cards": deck.map(func(s): return {"s": s, "up": false, "done": false}), "open": [], "wait": 0.0, "pairs": 0, "n": 6, "moves": 0}
	_set_time(40.0 * diff)
func _mem_rect(i: int) -> Rect2: return Rect2(50 + (i % 6) * 106, 30 + (i / 6) * 150, 94, 136)
func _memory_tick(dt: float) -> void:
	if st.wait > 0:
		st.wait -= dt
		if st.wait <= 0:
			for c in st.open: if not c.done: c.up = false
			st.open = []
func _memory_tap(p: Vector2) -> void:
	if st.wait > 0: return
	for i in st.cards.size():
		var c = st.cards[i]
		if _mem_rect(i).has_point(p) and not c.up and not c.done:
			c.up = true; st.open.append(c); Sfx.play("tick")
			if st.open.size() == 2:
				st.moves += 1
				if st.open[0].s == st.open[1].s:
					st.open[0].done = true; st.open[1].done = true; st.open = []; st.pairs += 1; Sfx.play("good")
					if st.pairs >= st.n: _finish(clampf(1.25 - (st.moves - 6) * .06, .3, 1)); return
				else: st.wait = .7
			return
func _memory_draw() -> void:
	for i in st.cards.size():
		var r := _mem_rect(i); var c = st.cards[i]
		if c.up or c.done:
			_rrect(r, Color.WHITE if not c.done else Color("#e6fbef"), 14); board.draw_style_box(UIK.sbox(Color(0, 0, 0, 0), 14, Color("#f0c9d8"), 2), r)
			_emoji(r.get_center(), c.s, 54, UIK.INK if kind == "chess" else Color.WHITE)
			if kind == "chess": _text(r.get_center(), c.s, 60)
		else:
			_rrect(r, UIK.ACCENT, 14); _rrect(r.grow(-8), UIK.ACCENT.lightened(.25), 10); _emoji(r.get_center(), "✿", 36)

# ======================================================================== PAINT
func _paint_setup() -> void:
	var shapes := {"Heart": func(t): return Vector2(16 * pow(sin(t), 3), -(13 * cos(t) - 5 * cos(2 * t) - 2 * cos(3 * t) - cos(4 * t))) * 8.5,
		"Star": func(t): var k := int(t / TAU * 10.0); var r := 120.0 if k % 2 == 0 else 52.0; var a0 := k * TAU / 10.0 - PI / 2; var a1 := (k + 1) * TAU / 10.0 - PI / 2; var f := fmod(t / TAU * 10.0, 1.0); var r2 := 52.0 if k % 2 == 0 else 120.0; return Vector2(cos(a0), sin(a0)) * r * (1 - f) + Vector2(cos(a1), sin(a1)) * r2 * f,
		"Flower": func(t): var r := 70 + 45 * cos(5 * t); return Vector2(cos(t), sin(t)) * r,
		"Wave": func(t): return Vector2(t / TAU * 520 - 260, sin(t * 2) * 70)}
	var name: String = G.choice(shapes.keys())
	info_l.text = "Trace the %s with your finger!" % name.to_lower()
	var pts := []
	for i in 160: pts.append(shapes[name].call(i / 160.0 * TAU) + Vector2(360, 170))
	st = {"tpl": pts, "strokes": [], "drawing": false, "name": name, "col": G.choice([Color("#ff4f8b"), Color("#8a5cff"), Color("#2aa8e0"), Color("#ff9a3c")])}
	_set_time(14.0)
	var b := UIK.btn("✔ Finish", _paint_score, "Pri"); b.position = Vector2(600, 280); board.add_child(b)
func _paint_score() -> void:
	if done: return
	var all: Array = []
	for s in st.strokes: all.append_array(s)
	if all.size() < 5: _finish(0.0); return
	var cov := 0
	for p in st.tpl:
		for q in all: if p.distance_to(q) < 20: cov += 1; break
	var acc := 0
	for q in all:
		var near := false
		for p in st.tpl: if p.distance_to(q) < 24: near = true; break
		if near: acc += 1
	_finish(pow(float(cov) / st.tpl.size(), .8) * (.4 + .6 * float(acc) / all.size()))
func _paint_draw() -> void:
	_rrect(Rect2(110, 10, 500, 310), Color("#fffdf7"), 8)
	for i in st.tpl.size(): if i % 3 == 0: board.draw_circle(st.tpl[i], 3, Color(.7, .6, .65, .6))
	for s in st.strokes:
		if s.size() > 1: board.draw_polyline(PackedVector2Array(s), st.col, 9, true)
		elif s.size() == 1: board.draw_circle(s[0], 4.5, st.col)
	_emoji(Vector2(60, 60), "🎨", 50)

# ======================================================================== COOK (chop → stir → plate)
func _cook_setup() -> void:
	st = {"stage": 0, "scores": [], "stage_score": 0.0}
	_cook_stage()
func _cook_stage() -> void:
	match st.stage:
		0:
			info_l.text = "Chop! Tap every ingredient."
			var items := []
			for i in 9: items.append({"p": Vector2(randf_range(80, 640), randf_range(60, 280)), "e": G.choice(["🥕", "🧅", "🍅", "🥒", "🫑", "🧄", "🥔", "🍄"]), "cut": false})
			st.items = items; st.stage_score = 0.0; _set_time(7.0 * diff)
		1:
			info_l.text = "Stir! Drag in circles around the pot."
			st.ang = 0.0; st.last = null; st.turns = 0.0; st.stage_score = 0.0; _set_time(6.0)
		2:
			info_l.text = "Plate it! Tap when the heat is just right."
			st.pos = 0.0; st.dir = 1.0; st.zone = randf_range(.35, .65); st.zw = .2 / diff; st.stage_score = 0.0; _set_time(0)
func _cook_next(sc: float) -> void:
	st.scores.append(sc); st.stage += 1
	if st.stage >= 3: _finish(_avg(st.scores)); return
	_cook_stage()
func _cook_tick(dt: float) -> void:
	if st.stage == 2:
		st.pos += st.dir * .8 * diff * dt
		if st.pos > 1 or st.pos < 0: st.dir *= -1; st.pos = clampf(st.pos, 0, 1)
func _cook_input(e: InputEvent, p) -> void:
	match st.stage:
		0:
			if p == null: return
			for it in st.items:
				if not it.cut and it.p.distance_to(p) < 42:
					it.cut = true; Sfx.play("tick", 1.0 + randf() * .4)
					var n: int = st.items.filter(func(x): return x.cut).size()
					st.stage_score = n / float(st.items.size())
					if n == st.items.size(): _cook_next(1.0)
					return
		1:
			var d = _drag_pos(e)
			if p != null: st.last = p
			elif d != null:
				var c := Vector2(360, 175)
				if st.last != null:
					var a0: float = (st.last - c).angle(); var a1: float = (d - c).angle()
					st.ang += absf(wrapf(a1 - a0, -PI, PI)); st.turns = st.ang / TAU
					st.stage_score = clampf(st.turns / 4.0, 0, 1)
					if st.turns >= 4.0: Sfx.play("good"); _cook_next(1.0)
				st.last = d
		2:
			if p == null: return
			var dd: float = absf(st.pos - st.zone) / (st.zw / 2)
			_cook_next(clampf(1.0 - dd * .7, 0, 1) if dd <= 1 else 0.0)
func _cook_draw() -> void:
	_text(Vector2(360, 18), ["1 · Chop", "2 · Stir", "3 · Plate"][mini(st.stage, 2)], 16, UIK.SOFT)
	match st.stage:
		0:
			_rrect(Rect2(40, 40, 640, 270), Color("#e8c9a0"), 20)
			for it in st.items:
				if it.cut: _emoji(it.p + Vector2(-8, 0), it.e, 30, Color(1, 1, 1, .5)); _emoji(it.p + Vector2(14, 6), "✂️", 18)
				else: _emoji(it.p, it.e, 48)
			_emoji(Vector2(660, 290), "🔪", 40)
		1:
			board.draw_circle(Vector2(360, 175), 120, Color("#5b5f66")); board.draw_circle(Vector2(360, 175), 106, Color("#e7a84a"))
			for i in 7: var a: float = st.ang * .8 + i * TAU / 7; _emoji(Vector2(360, 175) + Vector2(cos(a), sin(a)) * 60, ["🥕", "🧅", "🍄", "🍅", "🫑", "🧄", "🥔"][i], 26)
			if st.last: _emoji(st.last, "🥄", 40)
			_text(Vector2(620, 60), "%d / 4" % int(st.turns), 22)
		2:
			var r := Rect2(60, 230, 600, 34)
			_rrect(r, Color("#ffe0b2"), 16)
			_rrect(Rect2(r.position.x + (st.zone - st.zw / 2) * r.size.x, r.position.y, st.zw * r.size.x, r.size.y), Color("#7be0a5"), 16)
			var cx: float = r.position.x + st.pos * r.size.x
			board.draw_line(Vector2(cx, 220), Vector2(cx, 274), UIK.INK, 4)
			_emoji(Vector2(360, 120), "🍳", 90); _emoji(Vector2(cx, 200), "🔥", 26)

# ======================================================================== MIX
func _mix_setup() -> void:
	info_l.text = "Hold to pour each ingredient, release at the line!"
	st = {"k": 0, "levels": [], "targets": [], "fill": 0.0, "base": 0.0, "pouring": false, "ings": [["🍋", Color("#f7e463")], ["🍓", Color("#ff5a7a")], ["🧊", Color("#bfe8ff")]], "acc": []}
	var b := .0
	for i in 3: b += randf_range(.18, .28); st.targets.append(b)
	_set_time(0)
func _mix_tick(dt: float) -> void:
	if st.pouring: st.fill = minf(1.0, st.fill + .28 / diff * dt)
func _mix_release() -> void:
	if not st.pouring: return
	st.pouring = false
	var err: float = absf(st.fill - st.targets[st.k])
	st.acc.append(clampf(1.0 - err / .1, 0, 1)); Sfx.play("good" if err < .05 else "miss")
	st.levels.append(st.fill); st.k += 1
	if st.k >= 3: _finish(_avg(st.acc))
func _mix_draw() -> void:
	var g := Rect2(290, 40, 140, 260)
	var prev := 0.0
	for i in st.levels.size():
		var h: float = (st.levels[i] - prev) * g.size.y
		board.draw_rect(Rect2(g.position.x, g.end.y - st.levels[i] * g.size.y, g.size.x, h), st.ings[i][1]); prev = st.levels[i]
	if st.k < 3 and st.fill > prev:
		board.draw_rect(Rect2(g.position.x, g.end.y - st.fill * g.size.y, g.size.x, (st.fill - prev) * g.size.y), st.ings[st.k][1])
	board.draw_rect(g, Color(.4, .6, .7, .8), false, 4)
	if st.k < 3:
		var ty: float = g.end.y - st.targets[st.k] * g.size.y
		board.draw_dashed_line(Vector2(g.position.x - 30, ty), Vector2(g.end.x + 30, ty), UIK.ACCENT, 3, 8)
		_emoji(Vector2(g.end.x + 70, 60), st.ings[st.k][0], 60)
		if st.pouring: board.draw_line(Vector2(g.get_center().x, 0), Vector2(g.get_center().x, g.end.y - st.fill * g.size.y), st.ings[st.k][1], 8)
	_emoji(Vector2(140, 160), "🍸", 80)

# ======================================================================== ARCADE
func _arcade_setup() -> void:
	info_l.text = "Drag to catch stars ⭐ — dodge the bombs 💣!"
	st = {"px": 360.0, "objs": [], "t": .3, "pts": 0.0}
	_set_time(20.0)
func _arcade_tick(dt: float) -> void:
	st.t -= dt
	if st.t <= 0:
		st.t = randf_range(.25, .55) * diff
		st.objs.append({"p": Vector2(randf_range(30, 690), -20), "v": randf_range(150, 260) / diff, "e": "💣" if randf() < .25 else G.choice(["⭐", "⭐", "💎", "🍒"])})
	for o in st.objs: o.p.y += o.v * dt
	for o in st.objs.duplicate():
		if o.p.y > 285 and absf(o.p.x - st.px) < 56:
			st.objs.erase(o)
			if o.e == "💣": st.pts = maxf(0, st.pts - 3); Sfx.play("err")
			else: st.pts += 2 if o.e == "💎" else 1; Sfx.play("tick", 1.3)
		elif o.p.y > 350: st.objs.erase(o)
func _arcade_draw() -> void:
	board.draw_rect(Rect2(Vector2.ZERO, BOARD), Color("#1d1638"))
	for i in 30: board.draw_circle(Vector2(fmod(i * 97.0, 720), fmod(i * 53.0 + Time.get_ticks_msec() * .02 * (1 + i % 3), 330)), 1.4, Color(1, 1, 1, .5))
	for o in st.objs: _emoji(o.p, o.e, 34)
	_emoji(Vector2(st.px, 300), "🧺", 52)
	_text(Vector2(70, 24), "Score %d" % int(st.pts), 18, Color.WHITE)
