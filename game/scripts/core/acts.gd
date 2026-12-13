extends Node
## Interactions (port of legacy acts.js): object interactions, self interactions, socials, pets.
## Steps: {go:'obj'|'sim'|'pet'|'tile'|'entry'} | {fn: Callable(s,it)->null|'fail'|'wait'} | {do: anim|Callable, dur, until, rate, skill, skill2, fx, workout, sleeping, bubble, mini}

const ADULTS := ["teen", "ya", "adult", "elder"]
const ALL := ["child", "teen", "ya", "adult", "elder"]
var ACT: Dictionary
const STEP_KEYS := ["dur", "until", "rate", "skill", "skill2", "fx", "workout", "sleeping", "bubble", "mini"]
const TV_CH := [["Comedy", "😂", "playful"], ["Romance", "💕", "flirty"], ["Cooking Show", "👩‍🍳", null], ["Sports", "⚽", "energized"], ["Nature Docs", "🐋", "focused"], ["Drama", "🎭", "inspired"], ["Kids TV", "🦖", "playful"]]
const BOOKS := [["Mystery Novel", "📕", null, "fun"], ["Romance Novel", "💘", "flirty", "fun"], ["Cookbook", "📗", "cooking", "skill"], ["Fitness Guide", "📘", "fitness", "skill"], ["Logic Puzzles", "📕", "logic", "skill"], ["Joke Book", "📒", "comedy", "skill"], ["Art History", "📙", "painting", "skill"], ["Charm School", "📔", "charisma", "skill"], ["Gardening Almanac", "📗", "gardening", "skill"]]
const SELF := [["self_pushups", "Do Push-Ups", "💪"], ["self_situps", "Do Sit-Ups", "🤸"], ["self_jog", "Go Jogging", "🏃"], ["self_meditate", "Meditate", "🧘"], ["self_cry", "Have a Good Cry", "😢"], ["self_calm", "Calm Down", "😮‍💨"], ["self_homework", "Do Homework", "📝"], ["self_phone", "Browse Phone", "📱"], ["self_dance", "Dance Solo", "💃"], ["self_daydream", "Daydream", "💭"]]

func _ready() -> void:
	ACT = Sim.ACT
	_register()

# ---------- helpers ----------
func lot(): return G.curLot()
func obj(id): return Sim.cur_lot_obj(id)
func am(s, emo, w, mins, n, id = null): Sim.add_moodlet(s, emo, w, mins, n, id)
func clamp100(v: float) -> float: return clampf(v, 0, 100)
func addneed(s, k: String, v: float) -> void: s.needs[k] = clamp100(s.needs[k] + v)
func refresh(o) -> void: G.emit_ev("obj_changed", [o])
func ui(what: String, args := []) -> void: G.emit_ev("ui", [what] + args)

func U(id: String, n: String, i: String, o: Dictionary) -> void:
	var def = {"n": n, "i": i}; def.merge(o, true)
	def.steps = func(_s, _it):
		var arr = [{"go": "obj"}]; arr.append_array(o.get("pre", []))
		var st = {"do": o.get("anim", "idle")}
		for k in STEP_KEYS: if o.has(k): st[k] = o[k]
		arr.append(st); arr.append_array(o.get("post", [])); return arr
	ACT[id] = def

func power_ok(s, _o = null, _it = null):
	var h = G.hh_by_id(s.hh); var l = lot()
	if h and h.get("powerOff") and l and l.get("ownerHH") == h.id: return "The power is shut off — pay your bills!"
	return true
func not_broken(_s, o = null, _it = null):
	return "It's broken — needs repair." if o and o.get("state", {}).get("broken") else true
func both(fs: Array) -> Callable:
	return func(s, o = null, it = null):
		for f in fs:
			var r = f.call(s, o, it)
			if not (r == null or (r is bool and r)): return r
		return true
func charge(s, amt: float) -> bool:
	var h = G.hh_by_id(s.hh)
	if not h: return true
	if h.funds < amt: G.notify("Not enough Simoleons (%s needed)." % G.fmt(amt), "💸"); return false
	h.funds -= amt; return true
func break_chance(s, o, p := .006) -> void:
	if o and Lots.obj_def(o).get("breakable") and randf() < p:
		o.state.broken = true; G.notify("The %s broke!" % Lots.obj_def(o).name, "🔧"); s.bubble = "💥"; s.bubbleUntil = G.S.t + 20
func auto_of(it) -> bool: return it != null and it is Dictionary and it.get("auto", false)
func seat_near(s, c: Vector2, rad: float, extra := Callable()):
	var l = lot()
	return Sim.nearest_obj(l, s, func(x):
		var d = Lots.obj_def(x)
		if not d.get("seat") or Lots.free_slot(x, s.id) < 0: return false
		if Lots.obj_center(x).distance_to(c) >= rad: return false
		return extra.is_null() or extra.call(x))
func meal_by_id(id, list := []) -> Variant:
	for m in (list if list.size() else D.MEALS): if m.id == id: return m
	return null
func gym_bonus(s, _it = null) -> void:
	if lot() and lot().type == "gym": G.bump(s, "gymWorkout")
	G.bump(s, "workout")
	if Sim.has_trait(s, "active"): am(s, "energized", 2, 240, "Endorphin Rush")
	am(s, "confident", 1, 180, "Feeling Fit")
func fit(o: Dictionary, extra := {}) -> Dictionary:
	var d = {"ages": ["child"] + ADULTS, "tags": ["fitness"], "outfit": "athletic", "ev": "workout", "end": gym_bonus, "mini": "workout"}
	d.merge(o, true); d.merge(extra, true); return d
func pc_act(id: String, n: String, i: String, o: Dictionary) -> void:
	var end2 = o.get("end2")
	var d = {"anim": "type", "cond": both([power_ok, not_broken]), "ages": ALL,
		"pre": [{"fn": func(_s, it): var c = obj(it.objId); if c: c.state.on = true; refresh(c)}],
		"end": func(s, it):
			var c = obj(it.objId)
			if c: c.state.on = false; refresh(c)
			if end2: end2.call(s, it)}
	d.merge(o, true); d.end = d.end if not o.has("end") else o.end
	U(id, n, i, d)

func _register() -> void:
	# ----- basic -----
	ACT.goto = {"n": "Go Here", "i": "👣", "noAuto": 1, "steps": func(_s, it): return [{"go": "tile", "x": it.x, "y": it.y}]}
	ACT.leave_lot = {"n": "Leave", "i": "👋", "noAuto": 1, "steps": func(_s, _it): return [{"go": "entry"}, {"fn": func(s, _i): s.lotId = null; s.offlot = true; s.visitUntil = 0; s.queue = []}]}
	ACT.go_work = {"n": "Go to Work", "i": "💼", "noAuto": 1, "keepOutfit": 1,
		"outfit": func(s, _it): return "formal" if s.get("job") and not D.CAREERS[s.job.id].get("teen") else "everyday",
		"steps": func(_s, it): return [{"go": "entry"}, {"fn": func(s, _i):
			s.atWork = true; s.workEnd = it.end; s.queue = []
			G.notify("%s left for %s." % [s.first, "school" if it.get("school") else "work"], "🎒" if it.get("school") else "💼", s.id)}]}
	# ----- seating -----
	U("sit", "Sit", "🪑", {"anim": "sit", "dur": 40, "rate": {"energy": 2}, "adv": {"energy": 4}, "base": 1, "ages": ALL})
	ACT.sit.steps = func(_s, it): return [{"go": "obj"}, {"do": "sit", "dur": G.rint(20, 60) if it.get("auto") else 600, "rate": {"energy": 2}, "until": func(s, _i): return s.queue.size() > 0}]
	U("nap", "Nap", "😪", {"anim": "sleep", "until": func(s, _i): return s.needs.energy >= 95, "dur": 120, "rate": {"energy": 9}, "sleeping": 1, "adv": {"energy": 22}, "tags": ["nap"], "ages": ALL, "cond": func(s, _o, it): return true if not auto_of(it) or s.needs.energy < 40 else "no"})
	U("play_cards", "Play Solitaire", "🃏", {"anim": "counter", "dur": 45, "rate": {"fun": 16}, "skill": ["logic", 25], "adv": {"fun": 12}, "tags": ["games", "fun"], "ages": ALL, "ev": "games", "mini": "cards"})
	U("admire", "Admire", "😍", {"anim": "admire", "dur": 12, "rate": {"fun": 10}, "adv": {"fun": 3}, "ages": ALL, "fx": func(s, it, d): if it.t + d >= 11: am(s, "inspired", 1, 120, "Appreciated Decor")})
	U("homework", "Do Homework", "📝", {"anim": "type", "dur": 50, "rate": {"fun": -4}, "skill": ["logic", 15], "ages": ["child", "teen"], "mini": "quiz",
		"cond": func(s, _o, it): return "No homework." if not s.get("school") else ("done" if auto_of(it) and s.school.get("hw", 0) >= 70 else true),
		"adv": {"fun": 0}, "base": 16, "fx": func(s, _it, d): s.school.hw = minf(100, s.school.get("hw", 0) + d * 2.2); s.school.perf = clampf(s.school.perf + d * .25, -100, 100),
		"end": func(s, _it): am(s, "confident", 1, 240, "Homework Done")})
	U("study_desk", "Study", "📚", {"anim": "read_sit", "dur": 60, "skill": ["logic", 40], "rate": {"fun": -2}, "adv": {"fun": 1}, "base": 1, "tags": ["logic"], "ages": ALL})
	U("prep_food", "Prep a Salad", "🥗", {"anim": "counter", "dur": 25, "skill": ["cooking", 35], "adv": {"hunger": 20}, "ages": ADULTS, "mini": "cook", "end": func(s, _it): serve_meal(s, meal_by_id("salad"), 1)})
	U("wash_dishes", "Wash Dishes", "🧽", {"anim": "wash", "dur": 15, "adv": {"hygiene": 1}, "base": 0, "tags": ["clean"], "ages": ADULTS,
		"cond": func(_s, _o, _it): return true if lot().objects.any(func(o): return o.type == "dirty") else "No dirty dishes.",
		"end": func(s, _it):
			var d: Array = lot().objects.filter(func(o): return o.type == "dirty")
			for o in d.slice(0, 3): Sim.despawn_obj(lot(), o)
			if Sim.has_trait(s, "neat"): am(s, "happy", 1, 120, "Squeaky Clean")})
	U("wash_hands", "Wash Hands", "🧼", {"anim": "wash", "dur": 5, "rate": {"hygiene": 80}, "adv": {"hygiene": 6}, "ages": ALL})
	U("drink_water", "Drink Water", "💧", {"anim": "drink", "dur": 5, "rate": {"hunger": 20}, "adv": {"hunger": 2}, "ages": ALL})
	U("brush_teeth", "Brush Teeth", "🪥", {"anim": "brush_teeth", "dur": 8, "rate": {"hygiene": 70}, "adv": {"hygiene": 7}, "ages": ALL, "end": func(s, _it): am(s, "confident", 1, 240, "Fresh Breath")})
	# ----- beds -----
	ACT.sleep = {"n": "Sleep", "i": "😴", "adv": {"energy": 60}, "ages": ALL, "outfit": "sleep",
		"steps": func(_s, it): return [{"go": "obj"}, {"do": "sleep", "sleeping": 1, "dur": 900, "rate": {"energy": 13}, "bubble": "💤",
			"until": func(s, _i): return s.needs.energy >= 99 or (it.get("wakeAt") and G.S.t >= it.wakeAt),
			"fx": func(s, i2, d):
				var o = obj(i2.get("objId")); var m: float = Lots.obj_def(o).get("energyMult", 1.0) if o else 1.0
				s.needs.energy = clamp100(s.needs.energy + 13 * (m - 1) * d / 60.0)}],
		"end": func(s, it):
			var o = obj(it.get("objId"))
			if o and Lots.obj_def(o).get("comfort", 0) >= 8: am(s, "happy", 1, 300, "Slept Like Royalty")
			am(s, "energized", 1, 180, "Well Rested"),
		"cond": func(s, _o, it):
			var hr = G.hour_of(G.S.t)
			if auto_of(it): return true if s.needs.energy < 35 or ((hr >= 21 or hr < 7) and s.needs.energy < 80) else "no"
			return true if s.needs.energy < 92 else "Not sleepy."}
	U("relax_bed", "Relax", "🛌", {"anim": "lie", "dur": 40, "rate": {"energy": 5, "fun": 4}, "adv": {"energy": 5, "fun": 3}, "ages": ALL})
	U("jump_bed", "Jump on Bed", "🤸", {"anim": "jumping_jacks", "dur": 15, "rate": {"fun": 45, "energy": -10}, "adv": {"fun": 18}, "ages": ["child", "teen"], "tags": ["fun"], "pre": [{"fn": func(s, _it): s.lift = .5}], "ev": "games"})
	ACT.cuddle = {"n": "Cuddle", "i": "🥰", "noAuto": 1, "ages": ADULTS, "targetSim": 1, "cond": func(_s, _o, it): return true if it.get("target") else "Choose someone to cuddle.",
		"steps": func(s, it): return bed_pair(s, it, "lie", 40, {"social": 40, "fun": 20}),
		"end": func(s, it):
			var t = G.sim_by_id(it.target); var r = G.rel(s.id, t.id); r.r = clamp100(r.r + 5)
			am(s, "happy", 2, 240, "Cozy Cuddles"); am(t, "happy", 2, 240, "Cozy Cuddles")}
	ACT.woohoo = {"n": "WooHoo", "i": "💞", "noAuto": 1, "ages": ["ya", "adult", "elder"], "targetSim": 1,
		"cond": func(s, _o, it):
			var t = G.sim_by_id(it.get("target"))
			if not t: return "Choose your partner."
			return true if G.rel(s.id, t.id).r >= 45 else "Romance too low.",
		"steps": func(s, it): return bed_pair(s, it, "lie", 30, {"fun": 60, "social": 50, "energy": -6, "hygiene": -10}, "💕"),
		"end": func(s, it):
			var t = G.sim_by_id(it.target); var r = G.rel(s.id, t.id); r.r = clamp100(r.r + 10)
			for x in [s, t]: am(x, "happy", 3, 360, "Afterglow"); G.bump(x, "woohoo")
			if it.get("baby"): try_baby(s, t)}
	var tb: Dictionary = ACT.woohoo.duplicate()
	tb.n = "Try for Baby"; tb.i = "👶"
	tb.steps = func(s, it): it.baby = 1; return bed_pair(s, it, "lie", 30, {"fun": 50, "social": 50}, "💕")
	tb.cond = func(s, _o, it):
		var t = G.sim_by_id(it.get("target"))
		if not t: return "Choose your partner."
		var r = G.rel(s.id, t.id)
		if not (r.get("partner") or r.get("engaged") or r.get("married")): return "Must be partners first."
		if s.age == "elder" and t.age == "elder": return "Too old for babies."
		return true
	ACT.try_baby = tb
	ACT.join_bed = {"n": "Join", "i": "💗", "noAuto": 1, "steps": func(_s, it): return [{"go": "obj", "slot": it.slot}, {"do": "lie", "dur": it.get("dur", 30), "rate": {"social": 40, "fun": 40}, "bubble": "💗"}]}
	ACT.check_baby = {"n": "Check on Baby", "i": "👶", "ages": ADULTS, "adv": {"social": 5}, "base": 0, "cond": func(_s, o, _it): return true if baby_in_crib(o) else "The crib is empty.",
		"steps": func(_s, _it): return [{"go": "obj"}, {"do": "hold_baby", "dur": 20, "rate": {"social": 20}, "fx": func(s, it, d):
			var b = baby_in_crib(obj(it.objId))
			if b:
				addneed(b, "hunger", d * 2.5); addneed(b, "hygiene", d * 2.5); addneed(b, "social", d * 3); addneed(b, "energy", d * 1.2)
				var r = G.rel(s.id, b.id); r.f = clampf(r.f + d * .2, -100, 100)}],
		"end": func(s, _it): am(s, "happy", 1, 240, "Baby Snuggles")}
	# ----- plumbing -----
	U("use_toilet", "Use Toilet", "🚽", {"anim": "sit", "until": func(s, _i): return s.needs.bladder >= 99, "dur": 15, "rate": {"bladder": 420}, "adv": {"bladder": 75}, "ages": ALL, "cond": not_broken, "end": func(s, it): break_chance(s, obj(it.objId), .03), "pre": [{"fn": func(s, _it): s.seatH = .42}]})
	U("shower", "Take Shower", "🚿", {"anim": "wash", "until": func(s, _i): return s.needs.hygiene >= 99, "dur": 30, "rate": {"hygiene": 300}, "adv": {"hygiene": 55}, "ages": ALL, "cond": not_broken, "outfit": "swim", "bubble": "🫧", "end": func(s, it): am(s, "energized", 1, 120, "Invigorating Shower"); break_chance(s, obj(it.objId), .02), "ev": "shower"})
	U("bath", "Take Bath", "🛁", {"anim": "bath", "until": func(s, _i): return s.needs.hygiene >= 99, "dur": 50, "rate": {"hygiene": 160, "fun": 15, "energy": 3}, "adv": {"hygiene": 45, "fun": 5}, "ages": ALL, "outfit": "swim", "end": func(s, _it): am(s, "happy", 1, 180, "Relaxing Bath"), "ev": "shower"})
	U("bubble_bath", "Bubble Bath", "🫧", {"anim": "bath", "dur": 60, "rate": {"hygiene": 140, "fun": 25, "energy": 4}, "adv": {"hygiene": 40, "fun": 10}, "ages": ALL, "outfit": "swim", "bubble": "🫧", "end": func(s, _it): am(s, "happy", 2, 240, "Bubble Bliss"), "ev": "shower"})
	U("soak", "Soak", "♨️", {"anim": "sit", "dur": 60, "rate": {"hygiene": 30, "fun": 40, "social": 15}, "adv": {"fun": 20, "hygiene": 6}, "ages": ADULTS, "outfit": "swim", "pre": [{"fn": func(s, _it): s.seatH = .1}], "end": func(s, _it): am(s, "happy", 2, 240, "Hot Tub Bliss"), "tags": ["fun", "party"]})
	U("repair", "Repair", "🔧", {"anim": "pickup", "dur": func(s, _it): return 90 - G.skill_lvl(s, "handiness") * 6, "skill": ["handiness", 90], "ages": ADULTS, "adv": {"fun": 0}, "base": 14, "mini": "repair",
		"cond": func(_s, o, _it): return true if o and o.state.get("broken") else "Nothing to repair.",
		"end": func(s, it):
			var o = obj(it.objId)
			if o: o.state.broken = false
			G.notify("%s repaired the %s." % [s.first, Lots.obj_def(o).name if o else "object"], "🔧", s.id); am(s, "confident", 1, 180, "Handy Work")})
	# ----- kitchen / food -----
	ACT.cook = {"n": "Cook…", "i": "🍳", "ages": ADULTS, "adv": {"hunger": 60}, "base": 0, "tags": ["cook"], "menu": "meals",
		"autoOpts": func(s, _o):
			var ms: Array = D.MEALS.filter(func(m): return m.lvl <= G.skill_lvl(s, "cooking") and not m.get("dessert"))
			return {"meal": G.choice(ms).id, "servings": 4 if G.hhMembers(s).size() > 1 else 1, "label": "Cook"},
		"cond": func(s, _o, it):
			if not lot().objects.any(func(x): return x.type == "stove" and not x.state.get("broken")): return "Need a working stove."
			if it and it.get("meal"):
				var m = meal_by_id(it.meal)
				if m and not auto_of(it) and not charge(s, m.cost * (2.2 if it.get("servings", 1) > 1 else 1.0)): return "Can't afford ingredients."
			return true,
		"steps": func(s, it):
			var meal = meal_by_id(it.get("meal")); if meal == null: meal = D.MEALS[0]
			var fridge = Sim.nearest_obj(lot(), s, func(o): return o.type == "fridge")
			var stove = Sim.nearest_obj(lot(), s, func(o): return o.type == "stove" and not o.state.get("broken"))
			it.mealObj = meal; var st = []
			if fridge: st.append_array([{"go": "obj", "objId": fridge.id}, {"do": "pickup", "dur": 4}, {"fn": func(s2, i2): Sim.finish_cleanup(s2, i2); i2.objId = null}])
			if stove: st.append_array([{"go": "obj", "objId": stove.id}, {"do": "cook", "dur": meal.t * (1 - G.skill_lvl(s, "cooking") * .04), "skill": ["cooking", 60], "bubble": meal.i, "mini": "cook",
				"fx": func(s2, i2, d): if randf() < d * .0015 * (1 - G.skill_lvl(s2, "cooking") / 6.0) * float(s2.get("_burnMul", 1.0)) and not i2.get("burnt"): i2.burnt = true; s2.bubble = "🔥"; s2.bubbleUntil = G.S.t + 10}])
			st.append({"fn": func(s2, i2): serve_meal(s2, meal, i2.get("servings", 1), i2.get("burnt", false)); G.bump(s2, "cooked")})
			return st, "ev": "cook"}
	var gr: Dictionary = ACT.cook.duplicate()
	gr.n = "Grill…"; gr.i = "🔥"; gr.menu = "grill"
	gr.cond = func(s, _o, it):
		if it and it.get("meal"):
			var m = meal_by_id(it.meal, D.GRILL_MEALS)
			if m and not auto_of(it) and not charge(s, m.cost * (2.2 if it.get("servings", 1) > 1 else 1.0)): return "Can't afford ingredients."
		return true
	gr.autoOpts = func(s, _o): return {"meal": G.choice(D.GRILL_MEALS.filter(func(m): return m.lvl <= G.skill_lvl(s, "cooking"))).id, "servings": 4}
	gr.steps = func(_s, it):
		var meal = meal_by_id(it.get("meal"), D.GRILL_MEALS); if meal == null: meal = D.GRILL_MEALS[0]
		return [{"go": "obj"}, {"do": "cook", "dur": meal.t, "skill": ["cooking", 70], "bubble": meal.i, "mini": "cook"}, {"fn": func(s2, i2): serve_meal(s2, meal, i2.get("servings", 4)); G.bump(s2, "grilled"); G.bump(s2, "cooked")}]
	ACT.grill = gr
	ACT.eat = {"n": "Eat", "i": "🍽️", "adv": {"hunger": 75}, "ages": ALL, "tags": ["eat"], "cond": func(_s, o, _it): return true if o and o.state.get("servings", 0) > 0 else "Nothing left.",
		"steps": func(_s, _it): return [{"go": "obj"},
			{"fn": func(s, it):
				var o = obj(it.objId)
				if not o or o.state.get("servings", 0) <= 0: return "fail"
				o.state.servings -= 1; it.meal = o.state.duplicate(); Sim.finish_cleanup(s, it); it.objId = null
				if o.state.servings <= 0: Sim.despawn_obj(lot(), o)
				else: refresh(o)
				var seat = Sim.nearest_obj(lot(), s, func(x):
					if not Lots.obj_def(x).get("seat") or x.type == "beanbag" or Lots.free_slot(x, s.id) < 0: return false
					var c = Lots.obj_center(x)
					for k in lot().surf:
						var p: PackedStringArray = k.split(",")
						if Vector2(int(p[0]) + .5 - c.x, int(p[1]) + .5 - c.y).length() < 1.3: return true
					return false)
				it.seat = seat.id if seat else null
				return null},
			{"fn": func(_s2, it): if it.get("seat") != null: it.steps.insert(it.si + 1, {"go": "obj", "objId": it.seat})},
			{"do": "eat", "dur": 25, "rate": {}, "fx": func(s, _it, d): addneed(s, "hunger", d * 3.4), "bubble": "😋"},
			{"fn": func(s, it):
				var m: Dictionary = it.meal; s.calBal += m.get("cal", 500); var q: float = m.get("q", 3)
				if q >= 8: am(s, "happy", 2, 300, "Delicious Meal")
				elif q >= 5: am(s, "happy", 1, 240, "Tasty Food")
				elif q < 1: am(s, "uncomfortable", 1, 180, "Ate Burnt Food")
				if m.get("healthy"): am(s, "energized", 1, 180, "Healthy Eating")
				if m.get("cook") != null and m.cook != s.id:
					var c = G.sim_by_id(m.cook)
					if c: var r = G.rel(s.id, c.id); r.f = clampf(r.f + 2, -100, 100)
				G.bump(s, "meals")
				var sp = Sim.free_surface_near(lot(), s.x, s.y)
				if sp == null: sp = [int(floor(s.x)), int(floor(s.y))]
				if randf() < .8: Sim.spawn_dyn(lot(), "dirty", sp[0], sp[1])}], "ev": "eat"}
	U("quick_meal", "Grab a Quick Meal", "🥣", {"anim": "pickup", "dur": 3, "ages": ALL, "adv": {"hunger": 35}, "post": [{"do": "eat", "dur": 15, "rate": {"hunger": 140}, "bubble": "🥣"}], "end": func(s, _it): s.calBal += 380; charge(s, 5)})
	U("snack", "Have a Snack", "🍪", {"anim": "pickup", "dur": 3, "ages": ALL, "adv": {"hunger": 18, "fun": 3}, "tags": ["eat"], "post": [{"do": "eat", "dur": 8, "rate": {"hunger": 140, "fun": 20}, "bubble": "🍪"}], "end": func(s, _it): s.calBal += 250})
	U("microwave_meal", "Microwave Dinner", "🍲", {"anim": "counter", "dur": 8, "ages": ADULTS + ["child"], "adv": {"hunger": 40}, "cond": power_ok, "end": func(s, _it): serve_meal(s, {"id": "tv_dinner", "n": "TV Dinner", "i": "🍲", "cal": 520, "q": 2, "cost": 6}, 1); charge(s, 6)})
	U("make_tea", "Make Tea", "🍵", {"anim": "counter", "dur": 8, "ages": ALL, "adv": {"energy": 6, "fun": 3}, "post": [{"do": "coffee", "dur": 10, "rate": {"energy": 30}, "bubble": "🍵"}], "end": func(s, _it): am(s, "focused", 1, 120, "Calming Tea")})
	U("make_coffee", "Make Espresso", "☕", {"anim": "counter", "dur": 6, "ages": ADULTS, "adv": {"energy": 14}, "post": [{"do": "coffee", "dur": 8, "rate": {"energy": 70}, "bubble": "☕"}], "end": func(s, _it): am(s, "energized", 2, 180, "Caffeinated"), "skill": ["mixology", 10]})
	U("empty_trash", "Empty Trash", "🗑️", {"anim": "sweep", "dur": 6, "ages": ["child"] + ADULTS, "adv": {"fun": 0}, "base": 5, "cond": func(_s, o, _it): return true if o and o.state.get("full") else "The trash isn't full.", "end": func(_s, it): var o = obj(it.objId); if o: o.state.full = false})
	U("dive_trash", "Dive for Treasure", "🦝", {"anim": "pickup", "dur": 20, "ages": ADULTS, "rate": {"hygiene": -40, "fun": 20}, "adv": {"fun": 2}, "base": 0, "noAuto": 1, "end": func(s, _it):
		if randf() < .4:
			var v = G.rint(10, 80); G.hh_by_id(s.hh).funds += v; G.notify("%s found %s worth of treasure in the trash!" % [s.first, G.fmt(v)], "💰", s.id)
		else: G.notify("%s found nothing but banana peels." % s.first, "🍌", s.id)})
	U("buy_snack", "Buy Snack (§5)", "🍫", {"anim": "counter", "dur": 3, "ages": ALL, "adv": {"hunger": 15}, "cost": 5, "cond": func(s, _o, _it): return true if charge(s, 5) else "", "post": [{"do": "eat", "dur": 6, "rate": {"hunger": 160}}], "end": func(s, _it): s.calBal += 230})
	U("put_away", "Put Away", "📦", {"anim": "pickup", "dur": 3, "ages": ALL, "noAuto": 1, "end": func(_s, it): var o = obj(it.objId); if o: Sim.despawn_obj(lot(), o)})
	U("clean_dish", "Clean Up", "🧽", {"anim": "pickup", "dur": 5, "ages": ["child"] + ADULTS, "adv": {"hygiene": 2}, "base": 1.2, "tags": ["clean"], "end": func(s, it):
		var o = obj(it.objId)
		if o: Sim.despawn_obj(lot(), o)
		if Sim.has_trait(s, "neat"): am(s, "happy", 1, 90, "Tidied Up")})
	U("mop", "Mop Up", "🧹", {"anim": "mop", "dur": 8, "ages": ["child"] + ADULTS, "adv": {"hygiene": 2}, "base": 1.5, "tags": ["clean"], "end": func(_s, it): var o = obj(it.objId); if o: Sim.despawn_obj(lot(), o)})
	U("open_gift", "Open Gift", "🎁", {"anim": "happy", "dur": 5, "ages": ALL, "adv": {"fun": 25}, "end": func(s, it):
		var o = obj(it.objId)
		if o: Sim.despawn_obj(lot(), o)
		var v = G.rint(20, 300); G.hh_by_id(s.hh).funds += v; am(s, "happy", 2, 300, "Got a Gift"); G.notify("%s opened a gift: %s!" % [s.first, G.fmt(v)], "🎁", s.id)})
	# ----- electronics -----
	ACT.watch_tv = {"n": "Watch TV", "i": "📺", "adv": {"fun": 25, "energy": 2}, "ages": ALL, "tags": ["tv", "fun"], "cond": both([power_ok, not_broken]), "menu": "tv",
		"steps": func(_s, it):
			var ch: Array = TV_CH[it.ch if it.has("ch") else G.rint(0, TV_CH.size() - 1)]; it.chan = ch
			return [{"fn": func(s, i2):
					var tv = obj(i2.objId); tv.state.on = true; refresh(tv); var c = Lots.obj_center(tv)
					var seat = seat_near(s, c, 5.5); i2.tvId = tv.id
					i2.steps.insert(i2.si + 1, {"go": "obj", "objId": seat.id if seat else tv.id})},
				{"do": func(s, _i): return "tv" if s.get("seatH") else "idle", "dur": G.rint(45, 90) if it.get("auto") else 120, "rate": {"fun": 22}, "bubble": ch[1],
					"fx": func(s, i2, d):
						var tv = obj(i2.get("tvId"))
						if tv: var c = Lots.obj_center(tv); s.face = atan2(c.x - s.x, c.y - s.y)
						if ch[0] == "Cooking Show": Sim.gain_skill(s, "cooking", 12, d),
					"after": func(s, _i): if ch[2]: am(s, ch[2], 1, 120, "Watched " + ch[0])}],
		"end": func(s, it):
			var tv = obj(it.get("tvId"))
			if tv and not G.S.sims.any(func(x): return x != s and x.get("cur") and x.cur.get("tvId") == tv.id): tv.state.on = false; refresh(tv),
		"cancel": func(_s, it): var tv = obj(it.get("tvId")); if tv: tv.state.on = false; refresh(tv),
		"ev": "tv"}
	pc_act("browse_web", "Browse Web", "🌐", {"dur": 40, "rate": {"fun": 18}, "adv": {"fun": 14}, "skill": ["logic", 8], "tags": ["fun"]})
	pc_act("play_pc", "Play Games", "🎮", {"dur": 60, "rate": {"fun": 32}, "adv": {"fun": 24}, "skill": ["gaming", 55], "tags": ["games", "fun"], "ev": "games", "mini": "arcade", "end2": func(s, _it):
		G.bump(s, "pcGame")
		if s.emotion == "playful": am(s, "happy", 1, 120, "Epic Win")})
	pc_act("write_book", "Write a Book", "✍️", {"dur": 120, "rate": {"fun": 6}, "adv": {"fun": 6}, "base": 1, "skill": ["writing", 55], "tags": ["creative"], "ages": ADULTS, "end2": func(s, _it):
		var lvl = G.skill_lvl(s, "writing"); var v = int(round((40 + lvl * lvl * 35) * G.rand(.7, 1.4))); var h = G.hh_by_id(s.hh)
		if not h.has("royalties"): h.royalties = []
		h.royalties.append({"v": int(round(v / 6.0)), "days": 7 + lvl, "title": "%s %s %s" % [G.choice(["The", "A", "My"]), G.choice(["Secret", "Summer", "Last", "Velvet", "Midnight", "Silent", "Golden"]), G.choice(["Garden", "Promise", "Heart", "Storm", "Letter", "Kingdom", "Romance"])]})
		G.notify("%s finished writing a book! It will earn royalties for %d days." % [s.first, 7 + lvl], "📚", s.id); G.bump(s, "books")})
	pc_act("program", "Program App", "💻", {"dur": 90, "rate": {"fun": 4}, "adv": {"fun": 4}, "base": .8, "skill": ["programming", 55], "skill2": ["logic", 15], "tags": ["logic"], "ages": ADULTS, "end2": func(s, _it):
		G.bump(s, "programmed"); var lvl = G.skill_lvl(s, "programming")
		if lvl >= 2:
			var v = int(round(lvl * 40 * G.rand(.5, 1.5))); G.hh_by_id(s.hh).funds += v; G.notify("%s sold a little app for %s." % [s.first, G.fmt(v)], "💻", s.id)})
	pc_act("find_job", "Find a Job", "💼", {"dur": 5, "noAuto": 1, "ages": ADULTS, "end2": func(s, _it): ui("jobs", [s])})
	pc_act("social_media", "Post on Social Media", "📱", {"dur": 30, "rate": {"social": 20, "fun": 12}, "adv": {"social": 10, "fun": 6}, "skill": ["social_media", 45], "tags": ["fun"], "ages": ADULTS, "end2": func(s, _it):
		if G.skill_lvl(s, "social_media") >= 4 and randf() < .3:
			var v = G.skill_lvl(s, "social_media") * 25; G.hh_by_id(s.hh).funds += v; G.notify("%s's post went viral! Sponsorship: %s" % [s.first, G.fmt(v)], "📈", s.id)})
	pc_act("shop_online", "Shop Online", "🛍️", {"dur": 10, "noAuto": 1, "end2": func(s, _it): ui("shop_online", [s])})
	U("listen_music", "Listen to Music", "🎵", {"anim": "dance3", "dur": 45, "rate": {"fun": 18}, "adv": {"fun": 12}, "tags": ["music", "fun"], "ages": ALL, "cond": power_ok, "bubble": "🎶", "end": func(s, _it): if Sim.has_trait(s, "music_lover"): am(s, "inspired", 1, 180, "Moved by Music")})
	U("dance", "Dance", "💃", {"anim": "dance", "dur": 40, "rate": {"fun": 30, "energy": -6}, "adv": {"fun": 22}, "skill": ["dancing", 50], "tags": ["dance", "party", "fun"], "ages": ALL, "cond": power_ok, "ev": "dance", "end": func(s, _it): G.bump(s, "danced"); am(s, "playful", 1, 120, "Danced It Out")})
	ACT.dance.steps = func(_s, _it): return [{"go": "obj"}, {"fn": func(s, it): var t = Lots.random_free_tile(lot(), [s.x, s.y], 2); it.steps.insert(it.si + 1, {"go": "tile", "x": t[0], "y": t[1]})}, {"do": G.choice(["dance", "dance2", "dance3", "dance4"]), "dur": 40, "rate": {"fun": 30, "energy": -6}, "skill": ["dancing", 50], "bubble": "🎵", "mini": "dance"}]
	U("dance_floor", "Dance", "🪩", {"anim": "dance", "dur": 45, "rate": {"fun": 36, "energy": -7, "social": 10}, "adv": {"fun": 26, "social": 4}, "skill": ["dancing", 60], "tags": ["dance", "party", "fun"], "ages": ALL, "ev": "dance", "end": func(s, _it): G.bump(s, "danced"); am(s, "playful", 2, 150, "Dance Floor Fever")})
	ACT.dance_floor.steps = func(_s, _it): return [{"go": "obj"}, {"do": G.choice(["dance", "dance2", "dance4", "moonwalk"]), "dur": 45, "rate": {"fun": 36, "energy": -7, "social": 10}, "skill": ["dancing", 60], "mini": "dance"}]
	U("play_arcade", "Play Arcade", "🕹️", {"anim": "type", "dur": 40, "rate": {"fun": 34}, "adv": {"fun": 22}, "skill": ["gaming", 40], "tags": ["games", "fun"], "ages": ALL, "cond": both([power_ok, not_broken]), "ev": "games", "mini": "arcade"})
	U("play_console", "Play Video Games", "🎮", {"anim": "type", "dur": 60, "rate": {"fun": 34}, "adv": {"fun": 24}, "skill": ["gaming", 50], "tags": ["games", "fun"], "ages": ALL, "cond": power_ok, "ev": "games"})
	ACT.play_console.steps = func(_s, _it): return [{"go": "obj"}, {"fn": func(s, it):
			var c = Lots.obj_center(obj(it.objId)); var seat = seat_near(s, c, 5)
			if seat: it.steps.insert(it.si + 1, {"go": "obj", "objId": seat.id})}, {"do": "type", "dur": 60, "rate": {"fun": 34}, "skill": ["gaming", 50], "bubble": "🎮", "mini": "arcade"}]
	U("dj", "DJ a Set", "🎧", {"anim": "dance2", "dur": 60, "rate": {"fun": 30, "social": 10}, "adv": {"fun": 18}, "skill": ["music", 40], "skill2": ["dancing", 20], "tags": ["music", "party"], "ages": ADULTS, "mini": "rhythm", "end": func(s, _it): G.bump(s, "dj"); am(s, "confident", 2, 180, "Dropped the Beat"), "ev": "music"})
	U("toggle_light", "Turn On/Off", "💡", {"anim": "idle", "dur": 1, "ages": ALL, "noAuto": 1, "end": func(_s, it):
		var o = obj(it.objId)
		if o: o.state.on = not (o.state.get("on", true)); refresh(o)})
	# ----- decor -----
	U("water_plant", "Water", "💧", {"anim": "garden", "dur": 8, "skill": ["gardening", 20], "ages": ALL, "adv": {"fun": 3}, "tags": ["garden"], "ev": "garden"})
	U("practice_speech", "Practice Speech", "🗣️", {"anim": "talk", "dur": 45, "skill": ["charisma", 60], "rate": {"fun": 4}, "adv": {"fun": 3}, "base": .8, "ages": ADULTS, "end": func(s, _it): am(s, "confident", 1, 180, "Pep Talk")})
	U("admire_self", "Admire Self", "🪞", {"anim": "mirror", "dur": 8, "rate": {"fun": 15}, "adv": {"fun": 4}, "ages": ALL, "end": func(s, _it): am(s, "confident", 1, 120, "Looking Good")})
	ACT.change_outfit = {"n": "Change Outfit…", "i": "👗", "ages": ALL, "noAuto": 1, "menu": "outfits", "steps": func(_s, _it): return [{"go": "obj"}, {"do": "look", "dur": 3}, {"fn": func(s, it): s.outfitCat = it.cat if it.get("cat") else ("party" if s.outfitCat == "everyday" else "everyday")}], "ev": "outfit"}
	ACT.plan_outfit = {"n": "Plan Outfit (Wardrobe)", "i": "👚", "ages": ALL, "noAuto": 1, "steps": func(_s, _it): return [{"go": "obj"}, {"fn": func(s, _it2): ui("cas", [{"mode": "wardrobe", "simId": s.id}])}]}
	U("check_time", "Check Time", "🕒", {"anim": "think", "dur": 2, "ages": ALL, "noAuto": 1, "end": func(_s, _it): G.notify("It's %s, %s." % [G.clock_str(G.S.t), D.DAYN[G.dow(G.S.t)]], "🕒")})
	U("watch_fish", "Watch Fish", "🐠", {"anim": "look", "dur": 25, "rate": {"fun": 14}, "adv": {"fun": 9}, "ages": ALL, "end": func(s, _it): am(s, "focused", 1, 120, "Peaceful Fish")})
	U("feed_fish", "Feed Fish", "🐟", {"anim": "counter", "dur": 4, "ages": ALL, "adv": {"fun": 2}})
	U("warm_up", "Enjoy the Fire", "🔥", {"anim": "idle2", "dur": 30, "rate": {"fun": 14, "energy": 3}, "adv": {"fun": 10}, "ages": ALL, "end": func(s, _it): am(s, "happy", 1, 120, "Cozy Fire")})
	ACT.read_book = {"n": "Read a Book…", "i": "📖", "adv": {"fun": 16}, "ages": ALL, "tags": ["read", "fun"], "menu": "books",
		"steps": func(_s, it):
			var b: Array = BOOKS[it.book if it.has("book") else (G.rint(0, 1) if randf() < .5 else G.rint(0, BOOKS.size() - 1))]; it.bk = b
			return [{"go": "obj"}, {"fn": func(s, i2):
					Sim.finish_cleanup(s, i2); i2.objId = null
					var seat = seat_near(s, Vector2(s.x, s.y), 7)
					if seat: i2.steps.insert(i2.si + 1, {"go": "obj", "objId": seat.id})},
				{"do": "read", "dur": 50, "rate": {"fun": 20 if b[3] == "fun" else 8}, "bubble": b[1], "fx": func(s, _i2, d):
					if b[3] == "skill": Sim.gain_skill(s, b[2], 45, d)
					else: Sim.gain_skill(s, "writing", 10, d)},
				{"fn": func(s, _i2):
					if b[2] == "flirty": am(s, "flirty", 1, 120, "Read a Romance")
					if Sim.has_trait(s, "bookworm"): am(s, "happy", 1, 180, "Lost in a Book")}], "ev": "read"}
	var bb: Dictionary = ACT.read_book.duplicate(); bb.n = "Read Something"; bb.i = "📚"; bb.erase("menu"); ACT.browse_books = bb
	U("mourn", "Mourn", "🕊️", {"anim": "cry", "dur": 30, "rate": {"fun": -5}, "ages": ALL, "noAuto": 1, "end": func(s, _it): am(s, "sad", 2, 480, "Grieving")})
	U("check_mail", "Check Mail", "📬", {"anim": "idle", "dur": 3, "ages": ALL, "noAuto": 1, "end": func(s, _it):
		var h = G.hh_by_id(s.hh); var due = 0.0
		for b in h.get("bills", []): due += b.amount
		G.notify(("You have %s in unpaid bills." % G.fmt(due)) if due else "No bills right now. 📭", "📬")})
	ACT.pay_bills = {"n": "Pay Bills", "i": "🧾", "ages": ADULTS, "adv": {"fun": 0}, "base": 0, "cond": func(s, _o, _it): return true if G.hh_by_id(s.hh).get("bills", []).size() else "No bills to pay.", "steps": func(_s, _it): return [{"go": "obj"}, {"do": "dial", "dur": 3}, {"fn": func(s, _i): Life.pay_bills(s)}]}
	U("kick_gnome", "Kick Gnome", "🦶", {"anim": "fight", "dur": 3, "ages": ALL, "noAuto": 1, "end": func(s, _it):
		am(s, "playful", 1, 60, "Gnome Kicker")
		if randf() < .3: am(s, "tense", 2, 240, "Gnome Curse?"); G.notify("The gnome seems… displeased. 👀", "🧙")})
	U("climb_tree", "Climb Tree", "🌳", {"anim": "jumping_jacks", "dur": 20, "rate": {"fun": 30, "hygiene": -10}, "adv": {"fun": 12}, "ages": ["child", "teen"], "tags": ["outdoor", "fun"]})
	# ----- fitness -----
	U("run_treadmill", "Run on Treadmill", "🏃", fit({"anim": "run", "dur": 60, "rate": {"energy": -14, "hygiene": -12, "fun": 4}, "adv": {"fun": 4}, "base": 2.2, "skill": ["fitness", 70], "workout": "cardio", "cond": both([power_ok, not_broken])}))
	U("lift_weights", "Lift Weights", "🏋️", fit({"anim": "lift", "dur": 50, "rate": {"energy": -16, "hygiene": -12}, "adv": {"fun": 2}, "base": 2.2, "skill": ["fitness", 75], "workout": "strength"}, {"ages": ADULTS}))
	U("punch_bag", "Punch Bag", "🥊", fit({"anim": "punch", "dur": 40, "rate": {"energy": -15, "hygiene": -10, "fun": 10}, "adv": {"fun": 6}, "base": 1.8, "skill": ["fitness", 70], "workout": "strength"}, {"end": func(s, it): gym_bonus(s, it); s.moodlets = s.moodlets.filter(func(m): return m.emo != "angry")}))
	U("yoga", "Do Yoga", "🧘", fit({"anim": "yoga", "dur": 50, "rate": {"energy": -5, "fun": 8}, "adv": {"fun": 4}, "base": 2, "skill": ["fitness", 50], "workout": "cardio"}, {"end": func(s, it): gym_bonus(s, it); s.moodlets = s.moodlets.filter(func(m): return m.emo != "tense"); am(s, "focused", 1, 180, "Zen")}))
	U("meditate_mat", "Meditate", "🕉️", {"anim": "yoga", "dur": 40, "rate": {"fun": 6, "energy": 4}, "adv": {"fun": 3}, "base": 1, "ages": ADULTS, "end": func(s, _it): s.moodlets = s.moodlets.filter(func(m): return not (m.emo in ["tense", "angry", "sad"])); am(s, "focused", 2, 240, "Inner Peace")})
	U("cycle", "Cycle", "🚴", fit({"anim": "sit", "dur": 50, "rate": {"energy": -13, "hygiene": -12, "fun": 6}, "adv": {"fun": 4}, "base": 2.1, "skill": ["fitness", 65], "workout": "cardio"}))
	U("pullups", "Do Pull-Ups", "💪", fit({"anim": "flex", "dur": 30, "rate": {"energy": -15, "hygiene": -10}, "adv": {"fun": 2}, "base": 1.8, "skill": ["fitness", 80], "workout": "strength"}, {"ages": ADULTS}))
	U("shoot_hoops", "Shoot Hoops", "🏀", fit({"anim": "jumping_jacks", "dur": 40, "rate": {"energy": -10, "hygiene": -8, "fun": 22}, "adv": {"fun": 14}, "skill": ["fitness", 45], "workout": "cardio"}, {"outfit": null, "mini": "hoops"}))
	ACT.shoot_hoops.erase("outfit")
	# ----- hobbies -----
	U("paint", "Paint", "🎨", {"anim": "paint", "dur": 90, "rate": {"fun": 10}, "adv": {"fun": 10}, "base": 1, "skill": ["painting", 65], "tags": ["creative"], "ages": ALL, "ev": "paint", "mini": "paint", "end": func(s, _it):
		var lvl = G.skill_lvl(s, "painting"); var master = lvl >= 8 and randf() < .25 + (.2 if s.emotion == "inspired" else 0.0) + float(s.get("_miniBonus", 0.0))
		var v = int(round((25 + lvl * lvl * 22) * (4 if master else 1) * G.rand(.7, 1.3) * float(s.get("_valueMul", 1.0))))
		var nm = "%s%s %s%d" % ["Masterpiece: " if master else "", G.choice(["Sunset", "Portrait", "Still Life", "Dreamscape", "Abstract", "Garden", "City Lights", "Ocean"]), G.choice(["No.", "in Blue", "of Joy", "Study", "#"]), G.rint(1, 99)]
		G.hh_by_id(s.hh).inv.append({"kind": "painting", "name": nm, "value": v, "art": G.rint(1, 999999), "by": s.first})
		G.bump(s, "painted")
		if master: G.bump(s, "masterpiece")
		G.notify("%s finished a painting \"%s\" worth %s. It's in your household inventory." % [s.first, nm, G.fmt(v)], "🖼️", s.id)})
	U("play_guitar", "Play Guitar", "🎸", {"anim": "violin", "dur": 45, "rate": {"fun": 22}, "adv": {"fun": 14}, "skill": ["music", 60], "tags": ["music", "creative"], "ages": ALL, "ev": "music", "bubble": "🎶", "mini": "rhythm"})
	U("play_piano", "Play Piano", "🎹", {"anim": "piano", "dur": 45, "rate": {"fun": 22}, "adv": {"fun": 14}, "skill": ["music", 60], "tags": ["music", "creative"], "ages": ALL, "ev": "music", "bubble": "🎶", "mini": "rhythm", "pre": [{"fn": func(s, _it): s.seatH = .45}]})
	ACT.play_chess = {"n": "Play Chess", "i": "♟️", "adv": {"fun": 14}, "ages": ALL, "tags": ["logic", "games"], "steps": func(_s, _it): return [{"go": "obj"}, {"do": "think", "dur": 50, "rate": {"fun": 16}, "skill": ["logic", 55], "mini": "chess", "fx": func(s, it, d):
		var o = obj(it.objId); var opp = null
		if o: for u in o.get("users", []): if u != null and u != s.id: opp = u
		if opp != null: addneed(s, "social", d * .3); var r = G.rel(s.id, opp); r.f = clampf(r.f + d * .03, -100, 100)}], "ev": "games"}
	U("stargaze", "Stargaze", "🔭", {"anim": "look", "dur": 45, "rate": {"fun": 16}, "adv": {"fun": 10}, "skill": ["logic", 40], "tags": ["logic", "outdoor"], "ages": ALL, "end": func(s, _it): if G.hour_of(G.S.t) > 20 or G.hour_of(G.S.t) < 5: am(s, "inspired", 1, 180, "Starry Night")})
	U("make_drink", "Mix a Drink", "🍸", {"anim": "mix", "dur": 10, "skill": ["mixology", 60], "ages": ["ya", "adult", "elder"], "adv": {"fun": 8}, "tags": ["party"], "mini": "mix", "post": [{"do": "drink", "dur": 12, "rate": {"fun": 40, "social": 5}, "bubble": "🍹"}], "end": func(s, _it):
		G.bump(s, "drinks"); var d = G.choice(D.DRINKS.filter(func(x): return x.lvl <= G.skill_lvl(s, "mixology")))
		am(s, G.choice(["happy", "playful", "flirty", "confident"]), 1, 180, d.n if d else "Nice Drink")})
	ACT.order_drink = {"n": "Order Drink (§12)", "i": "🍹", "adv": {"fun": 12, "social": 4}, "ages": ["ya", "adult", "elder"], "tags": ["party"], "cost": 12,
		"cond": func(s, _o, it): return true if (auto_of(it) and not Sim.is_playable(s)) or charge(s, 12) else "",
		"steps": func(_s, _it): return [{"go": "obj"}, {"do": "drink", "dur": 20, "rate": {"fun": 35, "social": 8}, "bubble": "🍹"}],
		"end": func(s, _it): G.bump(s, "drinks"); am(s, G.choice(["happy", "playful", "flirty", "confident"]), 1, 180, G.choice(D.DRINKS).n), "ev": "social"}
	U("practice_comedy", "Practice Routine", "🎤", {"anim": "talk", "dur": 45, "skill": ["comedy", 60], "rate": {"fun": 10}, "adv": {"fun": 6}, "ages": ADULTS, "tags": ["fun"], "ev": "joke", "end": func(s, _it):
		if lot().type != "home" and G.skill_lvl(s, "comedy") >= 3:
			var v = G.skill_lvl(s, "comedy") * 20; G.hh_by_id(s.hh).funds += v; G.notify("%s killed it at open mic! Tips: %s" % [s.first, G.fmt(v)], "🎤", s.id); am(s, "confident", 2, 240, "Crowd Pleaser")})
	U("sing", "Sing", "🎙️", {"anim": "talk2", "dur": 30, "skill": ["music", 40], "rate": {"fun": 18}, "adv": {"fun": 8}, "ages": ALL, "tags": ["music"], "bubble": "🎤", "ev": "music", "mini": "rhythm"})
	U("tinker", "Tinker", "🔧", {"anim": "counter", "dur": 60, "skill": ["handiness", 60], "rate": {"fun": 8}, "adv": {"fun": 5}, "base": .8, "ages": ADULTS, "mini": "repair"})
	U("build_gadget", "Build a Gadget", "⚙️", {"anim": "counter", "dur": 120, "skill": ["handiness", 55], "rate": {"fun": 6}, "adv": {"fun": 3}, "ages": ADULTS, "noAuto": 1, "mini": "repair", "end": func(s, _it):
		var lvl = G.skill_lvl(s, "handiness"); var v = 40 + lvl * lvl * 15
		G.hh_by_id(s.hh).inv.append({"kind": "gadget", "name": G.choice(["Robo-Vac Prototype", "Smart Lamp", "Wind-Up Bird", "Drone Kit", "Toy Robot"]), "value": v}); G.notify("%s built a gadget worth %s!" % [s.first, G.fmt(v)], "⚙️", s.id)})
	U("plant_seed", "Plant Seeds", "🌱", {"anim": "plant", "dur": 15, "skill": ["gardening", 40], "ages": ALL, "adv": {"fun": 4}, "tags": ["garden", "outdoor"], "mini": "garden",
		"cond": func(_s, o, _it): return true if o and o.state.get("crop") == null else "Already planted.",
		"end": func(_s, it): var o = obj(it.objId); if o: o.state.crop = G.rint(0, D.CROPS.size() - 1); o.state.grow = 0; o.state.water = 60; refresh(o), "ev": "garden"})
	U("water_garden", "Water Garden", "💧", {"anim": "garden", "dur": 10, "skill": ["gardening", 30], "ages": ALL, "adv": {"fun": 4}, "tags": ["garden"], "mini": "garden",
		"cond": func(_s, o, _it): return true if o and o.state.get("crop") != null and o.state.get("water", 0) < 80 else "Doesn't need water.",
		"end": func(_s, it): var o = obj(it.objId); if o: o.state.water = 100, "ev": "garden"})
	U("harvest", "Harvest", "🧺", {"anim": "garden", "dur": 10, "skill": ["gardening", 40], "ages": ALL, "adv": {"fun": 8}, "base": 2, "tags": ["garden"], "mini": "garden",
		"cond": func(_s, o, _it): return true if o and o.state.get("grow", 0) >= 100 else "Not ready yet.",
		"end": func(s, it):
			var o = obj(it.objId); var c: Dictionary = D.CROPS[int(o.state.crop)]; var n: int = 1 + G.skill_lvl(s, "gardening") / 3 + int(s.get("_miniBonus", 0.0) * 2)
			for i in n: G.hh_by_id(s.hh).inv.append({"kind": "produce", "name": c.n, "icon": c.i, "value": int(round(c.v * (1 + G.skill_lvl(s, "gardening") * .15)))})
			o.state.crop = null; o.state.grow = 0; refresh(o); G.notify("%s harvested %d %s%s %s" % [s.first, n, c.n, "s" if n > 1 else "", c.i], c.i, s.id), "ev": "garden"})
	ACT.play_pool = {"n": "Play Pool", "i": "🎱", "adv": {"fun": 18}, "ages": ADULTS, "tags": ["games", "party", "fun"], "steps": func(_s, _it): return [{"go": "obj"}, {"do": "counter", "dur": 40, "rate": {"fun": 26}, "skill": ["logic", 20], "mini": "pool", "fx": func(s, it, d):
		var o = obj(it.objId)
		if o and o.get("users", []).any(func(u): return u != null and u != s.id): addneed(s, "social", d * .3)}], "ev": "games"}
	U("play_darts", "Play Darts", "🎯", {"anim": "wave", "dur": 25, "rate": {"fun": 24}, "adv": {"fun": 12}, "ages": ADULTS, "tags": ["games", "party"], "ev": "games", "mini": "darts"})
	U("roast_marshmallows", "Roast Marshmallows", "🍡", {"anim": "idle2", "dur": 25, "rate": {"fun": 20, "hunger": 12}, "adv": {"fun": 12, "hunger": 4}, "ages": ALL, "tags": ["outdoor", "fun"], "end": func(s, _it): s.calBal += 200; am(s, "happy", 1, 180, "S'mores!")})
	U("tell_stories", "Tell Spooky Stories", "👻", {"anim": "talk", "dur": 30, "rate": {"fun": 18, "social": 12}, "adv": {"fun": 10, "social": 6}, "skill": ["comedy", 20], "ages": ALL, "tags": ["outdoor", "social"]})
	# ----- kids -----
	U("play_toys", "Play with Toys", "🧸", {"anim": "garden", "dur": 40, "rate": {"fun": 35}, "adv": {"fun": 24}, "ages": ["child"], "skill": ["logic", 15], "tags": ["fun", "games"]})
	U("play_dollhouse", "Play Dollhouse", "🏠", {"anim": "garden", "dur": 40, "rate": {"fun": 35, "social": 6}, "adv": {"fun": 24}, "ages": ["child"], "skill": ["charisma", 15], "tags": ["fun"]})
	U("play_pretend", "Play Pretend Kitchen", "🧁", {"anim": "mix", "dur": 35, "rate": {"fun": 32}, "adv": {"fun": 22}, "ages": ["child"], "skill": ["cooking", 15], "tags": ["fun"]})
	U("swing", "Swing", "🛝", {"anim": "sit", "dur": 30, "rate": {"fun": 38}, "adv": {"fun": 22}, "ages": ALL, "tags": ["outdoor", "fun"]})
	U("draw_chalk", "Draw on Chalkboard", "🖍️", {"anim": "chalkboard", "dur": 30, "rate": {"fun": 25}, "adv": {"fun": 18}, "ages": ["child", "teen"], "skill": ["painting", 25], "tags": ["creative", "fun"], "mini": "paint"})
	U("celebrate_bday", "Celebrate Birthday", "🎂", {"anim": "cheer", "dur": 10, "ages": ALL, "noAuto": 1, "cond": func(s, _o, _it): return true if Sim.NEXT_AGE[s.age] != null else "Already an Elder.", "end": func(s, it):
		Life.age_up(s, true); var o = obj(it.objId)
		if o and o.type == "cake_stand": Sim.despawn_obj(lot(), o)})
	U("eat_cake", "Eat Cake", "🍰", {"anim": "eat", "dur": 15, "rate": {"hunger": 100, "fun": 20}, "adv": {"hunger": 18, "fun": 6}, "ages": ALL, "end": func(s, _it): s.calBal += 450; am(s, "happy", 1, 120, "Sweet Treat")})
	# ----- venue purchases -----
	U("browse_clothes", "Browse Clothes", "👗", {"anim": "look", "dur": 10, "ages": ALL, "adv": {"fun": 6}, "tags": ["fun"], "end": func(s, _it):
		if Sim.is_playable(s): ui("boutique", [s])
		else: am(s, "happy", 1, 120, "Retail Therapy")})
	U("buy_food", "Buy a Meal (§18)", "🥪", {"anim": "counter", "dur": 4, "ages": ALL, "adv": {"hunger": 50}, "cost": 18, "cond": func(s, _o, it): return true if (auto_of(it) and not Sim.is_playable(s)) or charge(s, 18) else "", "end": func(s, _it): serve_meal(s, G.choice([{"id": "sandwich", "n": "Club Sandwich", "i": "🥪", "cal": 560, "q": 5}, {"id": "bagel", "n": "Bagel", "i": "🥯", "cal": 380, "q": 4}, {"id": "croissant", "n": "Croissant", "i": "🥐", "cal": 420, "q": 6}]), 1)})
	U("buy_coffee", "Buy Coffee (§6)", "☕", {"anim": "counter", "dur": 4, "ages": ALL, "adv": {"energy": 12, "fun": 4}, "cost": 6, "cond": func(s, _o, it): return true if (auto_of(it) and not Sim.is_playable(s)) or charge(s, 6) else "", "post": [{"do": "coffee", "dur": 10, "rate": {"energy": 60}, "bubble": "☕"}], "end": func(s, _it): am(s, "energized", 1, 180, "Coffee Buzz")})
	U("buy_smoothie", "Buy Smoothie (§9)", "🥤", {"anim": "counter", "dur": 4, "ages": ALL, "adv": {"hunger": 18, "energy": 8}, "cost": 9, "cond": func(s, _o, it): return true if (auto_of(it) and not Sim.is_playable(s)) or charge(s, 9) else "", "post": [{"do": "drink", "dur": 10, "rate": {"hunger": 90, "energy": 30}, "bubble": "🥤"}], "end": func(s, _it): s.calBal += 220; am(s, "energized", 1, 180, "Protein Smoothie")})
	U("research_kiosk", "Research", "🔎", {"anim": "type", "dur": 40, "skill": ["logic", 40], "rate": {"fun": 6}, "adv": {"fun": 3}, "base": .5, "ages": ALL, "tags": ["logic"]})
	# ----- pet objects -----
	U("fill_bowl", "Fill Pet Bowl", "🥣", {"anim": "pickup", "dur": 4, "ages": ["child"] + ADULTS, "adv": {"fun": 0}, "base": 16,
		"cond": func(s, o, it):
			if not G.S.pets.any(func(p): return p.hh == s.hh): return "You have no pets."
			return "Bowl is full." if o.state.get("food", 0) >= (35 if auto_of(it) else 60) else true,
		"end": func(s, it): var o = obj(it.objId); if o: o.state.food = 100; charge(s, 3)})
	U("clean_litter", "Clean Litter Box", "🧹", {"anim": "sweep", "dur": 8, "ages": ["child"] + ADULTS, "adv": {"hygiene": 0}, "base": 8, "tags": ["clean"], "cond": func(_s, o, it): return true if o and o.state.get("dirty", 0) > (50 if auto_of(it) else 30) else "It's clean.", "end": func(_s, it): var o = obj(it.objId); if o: o.state.dirty = 0})
	# ----- cars -----
	for k in D.OBJ:
		if D.OBJ[k].get("car"): D.OBJ[k].acts = ["drive_to", "joyride", "wash_car", "tinker_car", "show_off_car"]
	ACT.drive_to = {"n": "Drive Somewhere…", "i": "🗺️", "noAuto": 1, "ages": ADULTS, "steps": func(_s, _it): return [{"go": "obj"}, {"fn": func(_s2, _i): ui("map")}]}
	U("joyride", "Go for a Joyride", "🏎️", {"anim": "idle", "dur": 1, "ages": ADULTS, "adv": {"fun": 20}, "tags": ["fun"], "noAuto": 1, "ev": "travel", "post": [{"fn": func(s, it):
		var o = obj(it.objId); var car: Dictionary = Lots.obj_def(o).car if o else {"fun": 3}
		s.offlot = true; s.returnAt = G.S.t + 60; addneed(s, "fun", car.fun * 6)
		am(s, "confident" if car.get("prestige", 0) >= 3 else "happy", 2, 240, "Joyride Thrills"); G.notify("%s went on a joyride! Back in an hour." % s.first, "🏎️", s.id)}]})
	U("wash_car", "Wash Car", "🧽", {"anim": "clean", "dur": 30, "rate": {"fun": 10, "hygiene": -15}, "adv": {"fun": 4}, "ages": ["child"] + ADULTS, "tags": ["outdoor"], "end": func(s, _it): am(s, "confident", 1, 180, "Shiny Ride")})
	U("tinker_car", "Tinker with Engine", "🔧", {"anim": "pickup", "dur": 50, "skill": ["handiness", 60], "rate": {"fun": 8, "hygiene": -12}, "adv": {"fun": 4}, "ages": ADULTS, "mini": "repair"})
	U("show_off_car", "Show Off Car", "😎", {"anim": "flex", "dur": 10, "rate": {"fun": 12}, "adv": {"fun": 6}, "ages": ADULTS, "end": func(s, it):
		var o = obj(it.objId); am(s, "confident", 2 if o and Lots.obj_def(o).car.get("prestige", 0) >= 3 else 1, 180, "Proud Car Owner")})
	# ----- self interactions -----
	ACT.self_pushups = {"n": "Do Push-Ups", "i": "💪", "noAuto": 1, "outfit": "athletic", "steps": func(_s, _it): return [{"do": "flex", "dur": 30, "rate": {"energy": -14, "hygiene": -10}, "skill": ["fitness", 60], "workout": "strength", "mini": "workout"}], "end": gym_bonus, "ev": "workout"}
	ACT.self_situps = {"n": "Do Sit-Ups", "i": "🤸", "noAuto": 1, "outfit": "athletic", "steps": func(_s, _it): return [{"do": "stretch", "dur": 30, "rate": {"energy": -12, "hygiene": -8}, "skill": ["fitness", 55], "workout": "cardio", "mini": "workout"}], "end": gym_bonus, "ev": "workout"}
	ACT.self_jog = {"n": "Go Jogging", "i": "🏃", "noAuto": 1, "outfit": "athletic", "steps": func(_s, _it): return [{"go": "entry"}, {"fn": func(s, _i): s.offlot = true; s.returnAt = G.S.t + 60; s.jogging = true; G.notify("%s went for a jog. Back in an hour!" % s.first, "🏃", s.id)}], "ev": "workout"}
	ACT.self_meditate = {"n": "Meditate", "i": "🧘", "noAuto": 1, "steps": func(_s, _it): return [{"do": "yoga", "dur": 30, "rate": {"fun": 5}}], "end": func(s, _it): s.moodlets = s.moodlets.filter(func(m): return not (m.emo in ["tense", "angry"])); am(s, "focused", 1, 180, "Mindful")}
	ACT.self_cry = {"n": "Have a Good Cry", "i": "😢", "noAuto": 1, "steps": func(_s, _it): return [{"do": "cry", "dur": 20}], "end": func(s, _it): s.moodlets = s.moodlets.filter(func(m): return m.emo != "sad"); am(s, "fine", 0, 60, "Let It Out")}
	ACT.self_calm = {"n": "Calm Down", "i": "😮‍💨", "noAuto": 1, "steps": func(_s, _it): return [{"do": "think", "dur": 15}], "end": func(s, _it): s.moodlets = s.moodlets.filter(func(m): return not (m.emo in ["angry", "tense"]))}
	ACT.self_homework = {"n": "Do Homework", "i": "📝", "noAuto": 1, "steps": func(_s, _it): return [{"do": "read", "dur": 45, "skill": ["logic", 12], "mini": "quiz", "fx": func(s, _it2, d):
		if s.get("school"): s.school.hw = minf(100, s.school.get("hw", 0) + d * 2.2); s.school.perf = clampf(s.school.perf + d * .2, -100, 100)}]}
	ACT.self_phone = {"n": "Browse Phone", "i": "📱", "adv": {"fun": 6}, "steps": func(_s, _it): return [{"do": "phone", "dur": 25, "rate": {"fun": 15, "social": 6}, "skill": ["social_media", 25]}]}
	ACT.self_dance = {"n": "Dance Solo", "i": "💃", "noAuto": 1, "steps": func(_s, _it): return [{"do": G.choice(["dance", "dance2", "dance3"]), "dur": 20, "rate": {"fun": 25}, "skill": ["dancing", 35], "mini": "dance"}], "ev": "dance"}
	ACT.self_daydream = {"n": "Daydream", "i": "💭", "noAuto": 1, "steps": func(_s, _it): return [{"do": "think", "dur": 15, "rate": {"fun": 8}}], "end": func(s, _it): am(s, "inspired", 1, 120, "Daydreamer")}
	# ----- social -----
	ACT.social = {"n": "Socialize", "i": "💬", "noAuto": 1, "steps": func(_s, it): return [{"go": "sim"}, {"fn": func(s, i2): return engage(s, i2)},
		{"do": func(_s2, i2): return social_anim(i2.soc, true), "dur": func(_s2, i2): return i2.get("dur", 10), "face": 1, "bubble": it.i, "fx": func(s, _i2, d): addneed(s, "social", d * .6)},
		{"fn": func(s, i2): social_outcome(s, G.sim_by_id(i2.target), i2.soc)}]}
	# ----- pets -----
	pet_act("pet_pet", "Pet", "🫳", "pickup", 10, func(s, p, d):
		var m = 2.0 if Sim.has_trait(s, "cat_lover" if p.kind == "cat" else "dog_lover") else 1.0
		p.needs.social = clamp100(p.needs.social + d * 4); addneed(s, "social", d * 1.2); addneed(s, "fun", d * 1.2); var r = G.rel(s.id, p.id); r.f = clampf(r.f + d * .5 * m, -100, 100))
	pet_act("play_pet", "Play", "🎾", "happy", 20, func(s, p, d): p.needs.fun = clamp100(p.needs.fun + d * 4); addneed(s, "fun", d * 1.6); var r = G.rel(s.id, p.id); r.f = clampf(r.f + d * .4, -100, 100))
	pet_act("cuddle_pet", "Cuddle", "🤗", "hold_baby", 12, func(s, p, d):
		p.needs.social = clamp100(p.needs.social + d * 5); addneed(s, "social", d * 1.5); var r = G.rel(s.id, p.id); r.f = clampf(r.f + d * .6, -100, 100)
		if d > 0 and randf() < .05: am(s, "happy", 1, 180, "Pet Snuggles"))
	pet_act("train_pet", "Train", "🎓", "talk", 25, func(_s, p, d): p.trained = minf(100, p.get("trained", 0) + d * .8); p.needs.fun = clamp100(p.needs.fun + d * 1.5))
	pet_act("groom_pet", "Groom", "🪮", "pickup", 15, func(s, p, d): p.needs.social = clamp100(p.needs.social + d * 2); addneed(s, "hygiene", -d * .3))
	pet_act("scold_pet", "Scold", "☝️", "angry", 6, func(s, p, d): var r = G.rel(s.id, p.id); r.f = clampf(r.f - d * .8, -100, 100); p.trained = minf(100, p.get("trained", 0) + d * .5))
	ACT.walk_dog = {"n": "Walk the Dog", "i": "🦮", "noAuto": 1, "steps": func(_s, _it): return [{"go": "pet"}, {"go": "entry"}, {"fn": func(s, it):
		var p = G.pet_by_id(it.pet); s.offlot = true; s.returnAt = G.S.t + 60
		if p:
			p.offlot = true; p.returnAt = G.S.t + 60; p.needs.fun = 100; p.needs.bladder = 100; p.needs.energy = maxf(30, p.needs.energy - 20); var r = G.rel(s.id, p.id); r.f = clampf(r.f + 8, -100, 100)
		addneed(s, "fun", 30); Sim.body_change(s, 40, "cardio"); G.notify("%s took %s for a walk." % [s.first, p.name if p else "the dog"], "🦮", s.id)}], "ev": "pet"}
	ACT.fish = {"n": "Go Fishing", "i": "🎣", "adv": {"fun": 12}, "ages": ALL, "tags": ["outdoor", "fun"], "steps": func(_s, _it): return [{"go": "obj"}, {"do": "fish", "dur": 45, "rate": {"fun": 18}, "skill": ["fishing", 50], "mini": "fish"}, {"fn": func(s, _it2): catch_fish(s)}]}

func catch_fish(s) -> void:
	var fishes = [["Minnow", "🐟", 6], ["Perch", "🐠", 14], ["Trout", "🐟", 28], ["Catfish", "🐡", 40], ["Salmon", "🍣", 65], ["Golden Koi", "✨", 220]]
	var lvl = G.skill_lvl(s, "fishing") if D.SKILLS.has("fishing") else 2
	var bonus: float = s.get("_miniBonus", 0.0)
	if randf() < .25 - bonus * .2: G.notify("%s didn't catch anything." % s.first, "🎣", s.id); return
	var idx: int = clampi(int(randf() * (2 + lvl * .4 + bonus * 3)), 0, fishes.size() - 1)
	var f: Array = fishes[idx]; G.hh_by_id(s.hh).inv.append({"kind": "fish", "name": f[0], "icon": f[1], "value": int(f[2] * G.rand(.8, 1.3))})
	G.bump(s, "fishCaught"); G.notify("%s caught a %s! %s" % [s.first, f[0], f[1]], f[1], s.id)

func pet_act(id: String, n: String, i: String, anim: String, dur: float, fx: Callable) -> void:
	ACT[id] = {"n": n, "i": i, "noAuto": 1, "ev": "pet", "steps": func(_s, _it): return [{"go": "pet"},
		{"fn": func(_s2, it): var p = G.pet_by_id(it.pet); if p: p.cur = {"anim": "happy" if anim == "pickup" else "play", "dur": dur, "t": 0.0}; p.path = null},
		{"do": anim, "dur": dur, "fx": func(s, it, d): var p = G.pet_by_id(it.pet); if p: p.face = atan2(s.x - p.x, s.y - p.y); fx.call(s, p, d)}]}

# ---------- beds / babies ----------
func bed_pair(_s, it, anim: String, dur: float, rate: Dictionary, bubble := "💗") -> Array:
	var t = G.sim_by_id(it.get("target"))
	return [{"go": "obj"}, {"fn": func(s, i2):
		if not t or t.lotId != s.lotId: return "fail"
		var o = obj(i2.objId); var slots = Lots.obj_slots(o); var other = -1
		for k in slots.size(): if k != i2.slot: other = k; break
		if other < 0: return "fail"
		Sim.cancel_cur(t); t.queue = []
		Sim.queue_act(t, "join_bed", {"objId": o.id, "slot": other, "front": 1, "dur": dur, "label": i2.n, "icon": i2.i})
		return null}, {"do": anim, "dur": dur, "rate": rate, "bubble": bubble}]
func try_baby(a, b) -> void:
	var mom = a if a.gender == "f" and a.age != "elder" else (b if b.gender == "f" and b.age != "elder" else null)
	if not mom or a.gender == b.gender: G.notify("%s and %s can't conceive together — try adopting via the phone!" % [a.first, b.first], "💡"); return
	if mom.get("pregnant"): return
	if randf() < .55:
		mom.pregnant = {"t0": G.S.t, "partner": b.id if mom == a else a.id}; am(mom, "happy", 2, 600, "Expecting!"); G.notify("🍼 %s is pregnant!" % mom.first, "🤰", mom.id)
	else: G.notify("No baby this time for %s and %s… keep trying!" % [a.first, b.first], "💭")
func baby_in_crib(o) -> Variant:
	if not o: return null
	for b in G.S.sims: if b.age == "baby" and b.get("cribId") == o.id and not b.get("dead"): return b
	return null
func baby_tick(s, dtm: float) -> void:
	s.anim = "lie"
	var crib = Sim.cur_lot_obj(s.get("cribId"))
	if crib:
		var c = Lots.obj_center(crib); s.face = crib.rot * PI / 2; s.x = c.x + sin(s.face) * .25; s.y = c.y + cos(s.face) * .25; s.lift = .42
	s.needs.energy = clamp100(s.needs.energy + (.25 if s.needs.energy < 55 else -.02) * dtm)
	if s.needs.hunger < 20 or s.needs.hygiene < 15 or s.needs.social < 15:
		s.bubble = "😭"; s.bubbleUntil = G.S.t + 2
		if randf() < dtm * .02:
			for p in G.hhMembers(s): if Sim.is_adultish(p): am(p, "tense", 1, 120, "Crying Baby")

# ---------- food ----------
func serve_meal(s, meal, servings: int, burnt := false) -> void:
	if meal == null: return
	var l = lot(); var sp = Sim.free_surface_near(l, s.x, s.y)
	var q = 0.0 if burnt else clampf(meal.get("q", 3) + G.skill_lvl(s, "cooking") * .5 + (1 if s.emotion == "inspired" else 0) + G.rand(-1, 1) + float(s.get("_miniBonus", 0.0)) * 3, 0, 10)
	var state = {"meal": meal.id, "name": ("Burnt " + meal.n) if burnt else meal.n, "icon": "🔥" if burnt else meal.i, "servings": servings, "q": q, "cal": meal.get("cal", 500), "cook": s.id, "healthy": meal.get("healthy", false)}
	var o
	if sp != null: o = Sim.spawn_dyn(l, "plate", sp[0], sp[1], state)
	else:
		var t = Lots.random_free_tile(l, [s.x, s.y], 2); o = Sim.spawn_dyn(l, "plate", t[0], t[1], state)
	if q >= 8: G.bump(s, "excellentMeal")
	if o and s.needs.hunger < 70: Sim.queue_act(s, "eat", {"objId": o.id, "front": 1, "auto": s.get("cur") != null and s.cur.get("auto", false)})
	if o and servings > 1:
		for m in G.hhMembers(s):
			if m != s and m.lotId == s.lotId and m.needs.hunger < 60 and m.queue.is_empty() and m.get("cur") == null: Sim.queue_act(m, "eat", {"objId": o.id, "auto": true})

# ---------- social ----------
func social_def(sid) -> Variant:
	for x in D.SOCIAL: if x.id == sid: return x
	return null
func is_family(a, b) -> bool:
	if b.get("parents", []).has(a.id) or a.get("parents", []).has(b.id): return true
	for p in a.get("parents", []): if b.get("parents", []).has(p): return true
	return false
func social_options(a, b) -> Array:
	var r = G.rel(a.id, b.id); var out = []; var fam = is_family(a, b)
	var romance_ok: bool = not fam and not (a.age in ["child", "baby"]) and not (b.age in ["child", "baby"]) and ((a.age == "teen") == (b.age == "teen"))
	for x in D.SOCIAL:
		if x.c == "romance" and not romance_ok: continue
		if x.id != "intro" and not r.get("met") and not (x.id in ["chat", "ask_day", "compliment", "joke", "silly", "insult", "flirt", "compliment_looks"]): continue
		if x.has("req") and x.req is Callable and not x.req.call(r, a, b): continue
		if x.id == "try_baby_ask" and (not Sim.is_adultish(a) or not Sim.is_adultish(b)): continue
		if x.c == "family" and not (fam or a.age == "child" or b.age == "child"): continue
		out.append(x)
	return out
func pick_social_auto(a, b) -> Variant:
	var opts = social_options(a, b).filter(func(x): return not x.get("big") and not x.get("special") and not x.get("always"))
	if opts.is_empty(): return null
	var r = G.rel(a.id, b.id); var w = []; var tot = 0.0
	for x in opts:
		var v = 1.0
		if x.c == "mean": v = (.6 if Sim.has_trait(a, "mean") or Sim.has_trait(a, "hotheaded") else .03) + (.5 if r.f < -20 else 0.0) + (.8 if a.emotion == "angry" else 0.0)
		if x.c == "romance": v = (.8 if r.r > 20 or (Sim.has_trait(a, "romantic") and r.f > 20) else .05) + (.8 if a.emotion == "flirty" else 0.0)
		if x.c == "funny": v = 1.5 if Sim.has_trait(a, "goofball") else .6
		if x.id == "intro": v = 5
		if x.id in ["chat", "ask_day"]: v = 1.5
		w.append(v); tot += v
	var t = randf() * tot
	for i in opts.size():
		t -= w[i]
		if t <= 0: return opts[i].id
	return opts[0].id
func queue_social(a, b, sid, auto := false) -> void:
	var x = social_def(sid)
	if x == null: return
	Sim.queue_act(a, "social", {"target": b.id, "soc": sid, "label": x.n, "icon": x.i, "auto": auto})
func social_anim(sid, actor: bool) -> String:
	var m = {"hug": "hug", "romantic_hug": "hug", "kiss": "kiss", "makeout": "kiss", "joke": "talk" if actor else "laugh", "silly": "dance2" if actor else "laugh", "insult": "angry", "argue": "angry", "fight": "fight", "highfive": "cheer", "flirt": "talk", "impression": "talk", "tickle": "talk" if actor else "laugh", "play_tag": "run", "propose": "bow" if actor else "cheer", "mock": "talk", "console": "hug", "breakup": "angry", "divorce": "angry", "shake_hands": "handshake", "intro": "handshake"}
	return m.get(sid, "talk" if actor else "talk2")
func engage(s, it) -> Variant:
	var t = G.sim_by_id(it.target)
	if not t or t.lotId != s.lotId or t.get("offlot") or t.get("atWork"): return "fail"
	if t.get("cur") and t.cur.get("sleeping"):
		s.bubble = "💤"; s.bubbleUntil = G.S.t + 10
		if Sim.is_playable(s) and not it.get("auto"): G.notify("%s is asleep." % t.first, "💤")
		return "fail"
	if t.age == "baby": return "fail"
	if t.get("cur") and (t.cur.get("auto") or t.cur.id in ["goto", "social"]) and not (t.cur.id == "social" and t.cur.get("target") == s.id):
		if t.cur.id != "social": Sim.cancel_cur(t)
	var dur = 6 if it.soc in ["kiss", "hug", "highfive", "romantic_hug"] else (12 if it.soc == "fight" else G.rint(8, 13)); it.dur = dur
	t.socialWith = s.id; t.socialUntil = G.S.t + dur; t.socialAnim = social_anim(it.soc, false)
	s.face = atan2(t.x - s.x, t.y - s.y); t.face = atan2(s.x - t.x, s.y - t.y)
	return null
func social_outcome(a, b, sid) -> void:
	if not b: return
	var x = social_def(sid); var r = G.rel(a.id, b.id); r.met = true
	var ch = .78 + r.f / 300.0 + G.skill_lvl(a, "charisma") * .02
	if x.c == "romance":
		ch = .45 + r.r / 150.0 + r.f / 400.0 + (.15 if a.emotion == "flirty" else 0.0) + (.15 if b.emotion == "flirty" else 0.0) + (.1 if Sim.has_trait(a, "romantic") else 0.0) + G.skill_lvl(a, "charisma") * .015
		var bp = G.partnerOf(b)
		if bp and bp.id != a.id: ch -= .4
	if x.c == "funny": ch += (.12 if Sim.has_trait(a, "goofball") else 0.0) + G.skill_lvl(a, "comedy") * .02 + (.1 if b.emotion == "playful" else 0.0)
	if x.c == "friendly": ch += (.1 if Sim.has_trait(a, "good") else 0.0) - (.15 if Sim.has_trait(b, "mean") else 0.0) + (.15 if Sim.has_trait(a, "magnetic") else 0.0)
	if b.emotion == "angry": ch -= .25
	if b.emotion == "sad" and x.id != "console": ch -= .1
	var gat = G.S.get("gathering")
	if gat and gat.members.has(a.id) and gat.members.has(b.id) and gat.get("perks", []).has("friendly"): ch += .15
	if x.get("big"):
		match x.id:
			"bff": ch = .3 + r.f / 140.0
			"ask_partner": ch = .1 + r.r / 85.0
			"propose": ch = (r.r - 40) / 55.0
			"marry": ch = .95
			"ask_home": ch = .4 + maxf(r.f, r.r) / 120.0
			_: ch = .6
	ch += float(a.get("_miniBonus", 0.0)) * .25
	var ok: bool = x.get("always", false) or x.c == "mean" or randf() < clampf(ch, .05, .98)
	var k = 1 + G.skill_lvl(a, "charisma") * .03
	if ok:
		if x.get("f"): r.f = clampf(r.f + x.f * (k if x.f > 0 else 1.0) * (1.5 if Sim.has_trait(a, "family") and b.get("parents", []).has(a.id) else 1.0), -100, 100)
		if x.get("r"): r.r = clampf(r.r + x.r * k, 0, 100)
		if x.get("soc"): addneed(a, "social", x.soc); addneed(b, "social", x.soc * .8)
		if x.get("fun"): addneed(a, "fun", x.fun); addneed(b, "fun", x.fun)
		if x.get("skill"): Sim.gain_skill(a, x.skill, 400, 10)
		if x.get("moodT"): am(b, x.moodT[0], x.moodT[1], x.moodT[2], x.moodT[3])
		if x.get("moodA"): am(a, x.moodA[0], x.moodA[1], x.moodA[2], x.moodA[3])
		if x.get("cost"): charge(a, x.cost)
		if x.get("stat"): G.bump(a, x.stat)
		if x.c == "romance" and x.get("r", 0) > 0: am(a, "flirty", 1, 120, "Feeling Flirty", "flirt"); am(b, "flirty", 1, 120, "Feeling Flirty", "flirt")
		if x.get("special"): special_social(a, b, x, r)
		a.bubble = "💢" if x.c == "mean" else ("💖" if x.c == "romance" else "😊"); a.bubbleUntil = G.S.t + 8
		Sim.fire_event(a, "social")
		if sid in ["joke", "silly"]: Sim.fire_event(a, "joke")
		if x.c == "romance": Sim.fire_event(a, "flirt")
		if sid in ["hug", "romantic_hug"]: Sim.fire_event(a, "hug")
		if x.c == "mean" and Sim.has_trait(a, "mean"): am(a, "happy", 1, 120, "Mean Streak")
		if x.c == "mean" and Sim.has_trait(b, "hotheaded"): am(b, "angry", 2, 180, "Furious")
	else:
		r.f = clampf(r.f - (3 if x.c == "romance" else 4), -100, 100)
		if x.c == "romance": r.r = clampf(r.r - 4, 0, 100)
		am(a, "embarrassed", 3 if x.get("big") else 1, 480 if x.get("big") else 90, "Rejected!" if x.get("big") else "Awkward Moment"); a.bubble = "😳"; a.bubbleUntil = G.S.t + 10
		if Sim.is_playable(a) or Sim.is_playable(b): G.notify("%s rejected %s's \"%s\"." % [b.first, a.first, x.n], "🙅", a.id)
func special_social(a, b, x, r) -> void:
	var who = "%s & %s" % [a.first, b.first]
	match x.special:
		"bff": r.bff = true; G.bump(a, "bff"); G.bump(b, "bff"); G.notify("%s are now Best Friends! 💛" % who, "💛")
		"partner":
			r.partner = true; G.notify("💑 %s are now partners!" % who, "💑"); am(a, "happy", 3, 600, "In Love"); am(b, "happy", 3, 600, "In Love")
			for s in [a, b]:
				for k in G.S.rels:
					var rr: Dictionary = G.S.rels[k]
					if rr != r and rr.get("partner"):
						var ab: PackedStringArray = k.split("_")
						if int(ab[0]) == s.id or int(ab[1]) == s.id: rr.partner = false; rr.r = maxf(0, rr.r - 30)
		"propose": r.engaged = true; r.partner = true; G.bump(a, "engaged"); G.bump(b, "engaged"); G.notify("💍 %s said YES! %s are engaged!" % [b.first, who], "💍"); am(a, "happy", 4, 900, "Just Engaged!"); am(b, "happy", 4, 900, "Just Engaged!"); G.emit_ev("sfx", ["level"])
		"marry":
			r.married = true; r.engaged = false; r.partner = true; G.bump(a, "married"); G.bump(b, "married"); G.notify("💒 %s got married! Congratulations!" % who, "💒"); am(a, "happy", 4, 1440, "Newlyweds"); am(b, "happy", 4, 1440, "Newlyweds")
			if b.hh == a.hh or Sim.is_playable(a): b.last = a.last
			G.emit_ev("sfx", ["level"])
		"breakup": r.partner = false; r.engaged = false; am(a, "sad", 2, 720, "Broke Up"); am(b, "sad", 3, 1440, "Heartbroken"); G.notify("💔 %s broke up." % who, "💔")
		"divorce": r.married = false; r.partner = false; am(a, "sad", 2, 1440, "Divorced"); am(b, "sad", 3, 1440, "Divorced"); G.notify("📜 %s are divorced." % who, "📜")
		"fight":
			addneed(a, "energy", -15); addneed(b, "energy", -15)
			var win = randf() < .5 + (G.skill_lvl(a, "fitness") - G.skill_lvl(b, "fitness")) * .06
			am(a if win else b, "confident", 2, 240, "Won a Fight"); am(b if win else a, "embarrassed", 2, 300, "Lost a Fight"); G.notify("🥊 %s won the fight!" % (a.first if win else b.first), "🥊")
		"movein":
			if G.hhMembers(a).size() >= 8: G.notify("Household is full (max 8).", "🏠"); return
			move_into(b, a.hh); G.notify("🏠 %s moved in with %s!" % [b.first, a.first], "🏠")
		"contact": r.contact = true; G.notify("📱 %s and %s exchanged numbers." % [a.first, b.first], "📱")
		"club":
			for c in G.S.clubs:
				if c.members.has(a.id) and not c.members.has(b.id): c.members.append(b.id); G.notify("%s joined %s!" % [b.first, c.name], c.icon); break
		"workout": Sim.queue_act(b, "self_pushups", {"front": 1}); Sim.queue_act(a, "self_pushups", {"front": 1}); r.f += 3
		"leave": Sim.queue_act(b, "leave_lot", {})
		"babytalk": am(a, "flirty", 1, 240, "Baby Fever"); am(b, "flirty", 1, 240, "Baby Fever"); G.notify("%s talked about having a baby. Use a double bed → \"Try for Baby\"!" % who, "👶")
		"homeworkhelp":
			if b.get("school"): b.school.perf = clampf(b.school.perf + 10, -100, 100); b.school.hw = minf(100, b.school.get("hw", 0) + 30)
func move_into(s, hh_id) -> void:
	var old = G.hh_by_id(s.hh)
	if old: old.members = old.members.filter(func(m): return m != s.id)
	var h = G.hh_by_id(hh_id); s.hh = hh_id
	if not h.members.has(s.id): h.members.append(s.id)
	s.visitUntil = 0
	if s.lotId == G.S.lotId: s.offlot = false
	Sim.refresh_whims(s)

# ---------- pets ----------
func make_pet(kind: String, o := {}) -> Dictionary:
	var br: Array = G.choice(D.PET_BREEDS[kind])
	var p = {"id": G.uid(), "kind": kind, "name": G.choice(D.PET_NAMES), "breed": br[0], "c1": br[1], "c2": br[2], "trait": G.choice(D.PET_TRAITS), "size": G.rand(.8, 1.15) if kind == "dog" else G.rand(.62, .75), "ears": "up" if kind == "dog" and randf() < .3 else "down",
		"needs": {"hunger": 80.0, "bladder": 80.0, "energy": 80.0, "fun": 70.0, "social": 70.0}, "hh": null, "lotId": null, "x": 2.0, "y": 2.0, "face": 0.0, "anim": "idle", "cur": null, "path": null}
	p.merge(o, true); G.S.pets.append(p); return p
func pet_tick(p, dtm: float) -> void:
	if p.get("lotId") != G.S.lotId or p.get("offlot"):
		for k in p.needs: p.needs[k] = clamp100(p.needs[k] + (70 - p.needs[k]) * .1 * dtm / 60.0)
		return
	var h = dtm / 60.0; var rates = {"hunger": 5, "bladder": 7, "energy": 4, "fun": 6, "social": 5}
	for k in rates: p.needs[k] = clamp100(p.needs[k] - rates[k] * h * (.3 if p.get("cur") and p.cur.get("kind") == "sleep" and k != "hunger" else 1.0))
	var l = lot()
	if p.get("cur"):
		var c: Dictionary = p.cur
		if p.get("path") and p.path.size():
			var sp: float = (3.0 if c.get("run") else 1.6) * dtm
			while sp > 0 and p.path.size():
				var tx: float = p.path[0][0]; var ty: float = p.path[0][1]; var dx = tx - p.x; var dy = ty - p.y; var d = sqrt(dx * dx + dy * dy)
				if d < 1e-3: p.path.pop_front(); continue
				p.face = atan2(dx, dy)
				if d <= sp: p.x = tx; p.y = ty; p.path.pop_front(); sp -= d
				else: p.x += dx / d * sp; p.y += dy / d * sp; sp = 0
			p.anim = "run" if c.get("run") else "walk"; return
		p.anim = c.anim; c.t += dtm
		for k in c.get("rate", {}): p.needs[k] = clamp100(p.needs[k] + c.rate[k] * h)
		if c.t >= c.dur:
			if c.has("end"): c.end.call(p)
			p.cur = null
		return
	var go = func(x: int, y: int):
		var pa = Lots.find_path(l, p.x, p.y, [[x, y]])
		if pa: p.path = pa.slice(1).map(func(q): return [q[0] + .5, q[1] + .5])
	if p.needs.bladder < 25:
		if p.kind == "cat":
			var lb = Sim.nearest_obj(l, p, func(o): return Lots.obj_def(o).get("litter"))
			if lb:
				var c = Lots.obj_center(lb); go.call(int(c.x), int(c.y) + 1)
				p.cur = {"anim": "sit", "dur": 6, "t": 0.0, "rate": {"bladder": 900}, "end": func(_p): lb.state.dirty = lb.state.get("dirty", 0) + 25}; return
		else:
			var t = Lots.random_free_tile(l)
			if not Lots.is_indoor(l, t[0], t[1]): go.call(t[0], t[1]); p.cur = {"anim": "sit", "dur": 5, "t": 0.0, "rate": {"bladder": 1000}}; return
		if p.needs.bladder < 5: Sim.spawn_dyn(l, "puddle", int(p.x), int(p.y)); p.needs.bladder = 90; G.notify("%s had an accident! 💦" % p.name, "🐾"); return
	if p.needs.hunger < 45:
		var b = Sim.nearest_obj(l, p, func(o): return Lots.obj_def(o).get("petBowl") and o.state.get("food", 0) > 0)
		if b:
			var c = Lots.obj_center(b); go.call(int(c.x), int(c.y))
			p.cur = {"anim": "eat", "dur": 10, "t": 0.0, "rate": {"hunger": 450}, "end": func(_p): b.state.food = maxf(0, b.state.food - 40)}; return
		elif p.needs.hunger < 20 and randf() < .02: p.bubble = "🍖"
	if p.needs.energy < 30:
		var bed = Sim.nearest_obj(l, p, func(o): return Lots.obj_def(o).get("petBed"))
		if bed: var c = Lots.obj_center(bed); go.call(int(c.x), int(c.y))
		p.cur = {"kind": "sleep", "anim": "sleep", "dur": 120, "t": 0.0, "rate": {"energy": 40}}; return
	if p.needs.fun < 50 and randf() < .5:
		var toy = Sim.nearest_obj(l, p, func(o): return Lots.obj_def(o).get("petToy") == p.kind or (p.kind == "cat" and o.type == "scratch_post"))
		if toy: var c = Lots.obj_center(toy); go.call(int(c.x), int(c.y) + 1)
		else: var t = Lots.random_free_tile(l, [p.x, p.y], 5); go.call(t[0], t[1])
		p.cur = {"anim": "play", "dur": 15, "t": 0.0, "run": true, "rate": {"fun": 120, "energy": -10}}; return
	if p.needs.social < 50:
		for s in G.S.sims:
			if s.get("lotId") == l.id and not s.get("offlot") and not s.get("atWork") and s.age != "baby" and s.hh == p.hh:
				go.call(int(s.x) + 1, int(s.y)); p.cur = {"anim": "happy", "dur": 8, "t": 0.0, "rate": {"social": 60}}; return
	var t = Lots.random_free_tile(l, [p.x, p.y], 5); go.call(t[0], t[1]); p.cur = {"anim": "sit" if randf() < .5 else "idle", "dur": G.rint(10, 40), "t": 0.0}
