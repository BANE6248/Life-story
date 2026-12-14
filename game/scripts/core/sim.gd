extends Node
## Sim engine: needs, mood, skills, body, action queue/runner, autonomy (port of legacy sim.js).

const NEEDS := [["hunger", "🍔", "Hunger"], ["energy", "⚡", "Energy"], ["bladder", "🚽", "Bladder"], ["hygiene", "🛁", "Hygiene"], ["fun", "🎉", "Fun"], ["social", "💬", "Social"]]
const DECAY := {"hunger": 6.2, "energy": 4.4, "bladder": 7.4, "hygiene": 3.8, "fun": 5.5, "social": 4.2}
const POS_EMO := ["happy", "confident", "energized", "flirty", "focused", "inspired", "playful"]
const SPAN := {"baby": 3, "child": 7, "teen": 7, "ya": 14, "adult": 14, "elder": 10}
const NEXT_AGE := {"baby": "child", "child": "teen", "teen": "ya", "ya": "adult", "adult": "elder", "elder": null}
const AGE_N := {"baby": "Baby", "child": "Child", "teen": "Teen", "ya": "Young Adult", "adult": "Adult", "elder": "Elder"}
const EMO_BOOST := {"fitness": "energized", "charisma": "confident", "logic": "focused", "programming": "focused", "writing": "inspired", "painting": "inspired", "music": "inspired", "comedy": "playful", "dancing": "playful", "social_media": "playful", "handiness": "focused", "cooking": "inspired", "gaming": "focused", "gardening": "happy", "mixology": "confident"}

var ACT = {}   # filled by Acts

func is_adultish(s) -> bool: return s.age in ["ya", "adult", "elder"]
func is_playable(s) -> bool: return s.get("hh") != null and s.get("hh") == G.S.get("activeHH")

func make_sim(o: Dictionary) -> Dictionary:
	var g: String = o.get("gender", "f" if randf() < .5 else "m"); var age: String = o.get("age", "ya")
	var s = {
		"id": G.uid(), "first": G.choice(D.NAMES_F if g == "f" else D.NAMES_M), "last": G.choice(D.SURNAMES), "gender": g, "age": age, "ageDays": G.rint(0, 4),
		"look": Looks.random_look(g, age), "outfits": Looks.random_outfits(g, age), "outfitCat": "everyday", "traits": [], "asp": G.choice(D.ASP.keys()), "aspMs": 0, "sat": 0, "rewards": [],
		"needs": {"hunger": G.rand(60, 95), "energy": G.rand(60, 95), "bladder": G.rand(60, 95), "hygiene": G.rand(60, 95), "fun": G.rand(50, 90), "social": G.rand(50, 90)},
		"moodlets": [], "emotion": "fine", "moodVal": 0, "skills": {}, "stats": {}, "fat": 40.0, "muscle": 30.0, "calBal": 0.0, "job": null, "school": null, "hh": null, "lotId": null,
		"x": 1.0, "y": 1.0, "face": 0.0, "anim": "idle", "queue": [], "cur": null, "path": null, "parents": [], "whims": [], "autonomy": true, "lastAuto": 0,
	}
	s.merge(o, true)
	if age == "baby" and not o.has("ageDays"): s.ageDays = 0
	s.look.gender = g; s.fat = s.look.get("fat", s.fat); s.muscle = s.look.get("muscle", s.muscle)
	if s.traits.is_empty():
		var tk: Array = D.TRAITS.keys(); tk.shuffle()
		s.traits = tk.slice(0, 1 if age == "child" else (2 if age == "teen" else 3))
	G.S.sims.append(s); G.sim_map[int(s.id)] = s
	return s

func has_trait(s, t: String) -> bool: return s.traits.has(t) or s.get("rewards", []).has(t)

# ---------- needs & mood ----------
func add_moodlet(s, emo: String, w: float, mins, n: String, id = null) -> void:
	id = id if id != null else n
	for m in s.moodlets:
		if m.id == id:
			m.until = (G.S.t + mins) if mins else null; m.w = maxf(m.w, w); return
	s.moodlets.append({"id": id, "n": n, "emo": emo, "w": w, "until": (G.S.t + mins) if mins else null})
func remove_moodlet(s, id) -> void: s.moodlets = s.moodlets.filter(func(m): return m.id != id)

func compute_emotion(s) -> void:
	s.moodlets = s.moodlets.filter(func(m): return m.get("until") == null or m.until > G.S.t)
	var nd: Dictionary = s.needs; var auto = []
	if s.age != "baby":
		if nd.hunger < 12: auto.append(["uncomfortable", 3, "Starving"])
		elif nd.hunger < 28: auto.append(["uncomfortable", 1, "Hungry"])
		if nd.energy < 10: auto.append(["tense", 2, "Exhausted"])
		elif nd.energy < 25: auto.append(["uncomfortable", 1, "Tired"])
		if nd.bladder < 15: auto.append(["uncomfortable", 3, "Bursting"])
		elif nd.bladder < 30: auto.append(["uncomfortable", 1, "Gotta Go"])
		if nd.hygiene < 20: auto.append(["embarrassed", 1, "Smelly"])
		if nd.fun < 15: auto.append(["bored", 2, "Bored Stiff"])
		elif nd.fun < 30: auto.append(["bored", 1, "Bored"])
		if nd.social < 15: auto.append(["sad", 2, "Lonely"])
		elif nd.social < 30: auto.append(["sad", 1, "Lonely"])
		if nd.values().all(func(v): return v > 70): auto.append(["happy", 1, "Content"])
		if has_trait(s, "cheerful"): auto.append(["happy", 1, "Cheerful"])
		if has_trait(s, "gloomy") and randf() < .002: add_moodlet(s, "sad", 1, 240, "Gloomy Thoughts")
		if has_trait(s, "self_assured"): auto.append(["confident", 1, "Self-Assured"])
	s.autoMoodlets = auto.map(func(a): return {"emo": a[0], "w": a[1], "n": a[2], "auto": 1})
	var sum = {}
	for m in s.moodlets + s.autoMoodlets: sum[m.emo] = sum.get(m.emo, 0.0) + m.w
	var best = "fine"; var bw = 0.0
	for e in sum:
		if sum[e] > bw or (sum[e] == bw and POS_EMO.has(e)): best = e; bw = sum[e]
	if bw < 1: best = "fine"
	s.emotion = best; s.moodVal = 0.0
	for e in sum: s.moodVal += sum[e] if (POS_EMO.has(e) or e == "fine") else -sum[e]

func decay_needs(s, dtm: float) -> void:
	var h = dtm / 60.0; var sleeping: bool = s.get("cur") != null and s.cur.get("sleeping", false)
	var gat = G.S.get("gathering")
	for k in DECAY:
		var r: float = DECAY[k]
		for t in s.traits:
			var td = D.TRAITS.get(t)
			if td and td.has("decay") and td.decay.has(k): r *= td.decay[k]
		if has_trait(s, "steel_bladder") and k == "bladder": r *= .5
		if has_trait(s, "never_weary") and k == "energy": r *= .6
		if has_trait(s, "iron_stomach") and k == "hunger": r *= .6
		if sleeping: r *= 0.0 if k == "energy" else (.45 if k in ["bladder", "hunger"] else (.15 if k in ["fun", "social"] else .3))
		if s.age == "baby": r *= 0.0 if k == "fun" else 1.2
		if s.get("atWork"): r *= .7 if k == "fun" else (.2 if k == "social" else (.8 if k == "hygiene" else .85))
		if gat and gat.get("perks", []).has("energy") and k == "energy": r *= .7
		s.needs[k] = clampf(s.needs[k] - r * h, 0, 100)
		if s.get("atWork") and k in ["bladder", "hunger"]: s.needs[k] = maxf(s.needs[k], 55)
	s.calBal -= 72 * h
	if s.needs.bladder <= 0 and s.age != "baby" and not s.get("atWork"):
		s.needs.bladder = 70; add_moodlet(s, "embarrassed", 3, 240, "Had an Accident"); G.notify("%s had an accident! 💦" % s.first, "💦", s.id)
		var lot = G.curLot()
		if lot and s.lotId == lot.id: spawn_dyn(lot, "puddle", int(floor(s.x)), int(floor(s.y)))
		cancel_all(s)
	if s.needs.energy <= 0 and not sleeping and not s.get("atWork") and s.age != "baby":
		s.needs.energy = 20; add_moodlet(s, "tense", 2, 300, "Passed Out"); G.notify("%s passed out from exhaustion! 😵" % s.first, "😵", s.id); cancel_all(s)

func gain_skill(s, id: String, xp_per_hour: float, dtm: float) -> void:
	if not D.SKILLS.has(id): return
	var m = 1.0
	for t in s.traits:
		var td = D.TRAITS.get(t)
		if td and td.has("skill") and td.skill.has(id): m *= td.skill[id]
	if s.emotion == EMO_BOOST.get(id, ""): m *= 1.5
	if has_trait(s, "fast_learner"): m *= 1.3
	var gat = G.S.get("gathering")
	if gat and gat.get("perks", []).has("skill") and gat.members.has(s.id): m *= 1.25
	if s.age == "child": m *= 1.2
	m *= float(s.get("_skillMul", 1.0))
	var before = G.skill_lvl(s, id)
	s.skills[id] = s.skills.get(id, 0.0) + xp_per_hour * dtm / 60.0 * m
	var after = G.skill_lvl(s, id)
	if after > before:
		G.notify("%s reached %s level %d! %s" % [s.first, D.SKILLS[id].n, after, D.SKILLS[id].i], D.SKILLS[id].i, s.id)
		add_moodlet(s, "confident", 1, 240, "Learned Something"); G.emit_ev("sfx", ["level"])

func body_change(s, workout_min: float, kind: String) -> void:
	var fit = 1.5 if has_trait(s, "fit_to_t") else 1.0
	s.calBal -= workout_min * 5.5 * fit
	s.muscle = clampf(s.muscle + workout_min / 60.0 * (1.6 if kind == "strength" else .6) * fit, 0, 100)

func daily_body(s) -> void:
	var k = 1.4 if has_trait(s, "glutton") else 1.0
	var delta = clampf(s.calBal / 900.0 * (k if s.calBal > 0 else 1.0), -4, 4)
	s.fat = clampf(s.fat + delta, 0, 100); s.calBal = 0.0
	if not G.st(s, "workedOutToday"): s.muscle = clampf(s.muscle - .35, 15, 100)
	s.stats.workedOutToday = 0

# ---------- actions ----------
func queue_act(s, id: String, opts := {}) -> Variant:
	var def = ACT.get(id)
	if def == null: push_warning("no act " + id); return null
	if s.queue.size() >= 8: return null
	var n = opts.get("label", null)
	if n == null: n = def.n.call(opts) if def.n is Callable else def.n
	var it = {"id": id, "n": n, "i": opts.get("icon", def.get("i", "")), "si": 0, "t": 0.0, "uid": G.uid()}
	it.merge(opts, true)
	if opts.get("front"): s.queue.push_front(it)
	else: s.queue.append(it)
	# a direct order (anything not autonomous) replaces what the sim chose to do on their own
	if not opts.get("auto"):
		s.queue = s.queue.filter(func(q): return q == it or not q.get("auto"))
		if s.get("cur") and s.cur.get("auto") and not s.cur.get("crit"): cancel_cur(s)
	return it

func cancel_cur(s, _reason = null) -> void:
	var it = s.get("cur")
	if it == null: return
	var def = ACT.get(it.id)
	if def and def.has("cancel"): def.cancel.call(s, it)
	finish_cleanup(s, it); s.cur = null; s.path = null; s.anim = "idle"
## an object was sold, moved or removed: stop anyone using it or queued to use it
func release_obj(oid) -> void:
	for s in G.S.sims:
		if s.get("cur") and s.cur.get("objId") != null and int(s.cur.objId) == int(oid): cancel_cur(s)
		if s.get("queue"): s.queue = s.queue.filter(func(q): return q.get("objId") == null or int(q.objId) != int(oid))
func cancel_all(s) -> void: cancel_cur(s); s.queue = []
func finish_cleanup(s, it) -> void:
	if it.get("objId") != null:
		var o = cur_lot_obj(it.objId)
		if o and o.has("users"):
			for i in o.users.size(): if o.users[i] == s.id: o.users[i] = null
	if it.get("prevOutfit") and s.outfitCat != it.prevOutfit and not it.get("keepOutfit"): s.outfitCat = it.prevOutfit
	s.lift = 0.0; s.erase("seatH"); s.erase("running")
	for k in ["miniGame", "_miniBonus", "_skillMul", "_rateMul"]: s.erase(k)
	if it.get("sleeping"): it.sleeping = false
	if s.get("sitAt"): s.x = s.sitAt[0]; s.y = s.sitAt[1]; s.sitAt = null

func cur_lot_obj(id) -> Variant:
	var lot = G.curLot()
	return lot.objMap.get(int(id)) if lot and lot.has("objMap") and id != null else null

func start_next(s) -> bool:
	if s.queue.is_empty(): return false
	var it: Dictionary = s.queue.pop_front(); var def = ACT[it.id]
	if def.has("cond"):
		var o = cur_lot_obj(it.objId) if it.get("objId") != null else null
		var r = def.cond.call(s, o, it)
		if not (r == null or (r is bool and r == true)):
			if not it.get("auto"):
				s.bubble = "🚫"; s.bubbleUntil = G.S.t + 20
				if r is String and is_playable(s): G.notify("%s: %s" % [s.first, r], "🚫", s.id)
			return true
	it.steps = def.steps.call(s, it); it.si = 0; it.t = 0.0; s.cur = it
	if it.get("run"): s.running = true
	if def.has("outfit") and def.outfit != null and s.age != "baby":
		# change clothes on arrival (first "do" step), not before walking over
		it.prevOutfit = s.outfitCat; it.pendingOutfit = def.outfit.call(s, it) if def.outfit is Callable else def.outfit
	return true

func fail_act(s, msg = null) -> void:
	if s.get("cur") and not s.cur.get("auto") and is_playable(s) and msg: G.notify("%s %s" % [s.first, msg], "🤷", s.id)
	if is_playable(s): s.bubble = "❓"; s.bubbleUntil = G.S.t + 15
	cancel_cur(s)

func set_path(s, path: Array) -> void: s.path = path.slice(1).map(func(p): return [p[0] + .5, p[1] + .5])
func move_along(s, dtm: float) -> bool:
	if s.get("path") == null or s.path.is_empty(): return true
	var speed: float = (3.2 if s.get("running") else 1.9) * dtm
	if s.age == "child": speed *= .85
	if s.age == "elder": speed *= .8
	while speed > 0 and s.path.size():
		var tx: float = s.path[0][0]; var ty: float = s.path[0][1]; var dx: float = tx - s.x; var dy: float = ty - s.y; var d = sqrt(dx * dx + dy * dy)
		if d < 1e-3: s.path.pop_front(); continue
		s.face = atan2(dx, dy)
		if d <= speed: s.x = tx; s.y = ty; s.path.pop_front(); speed -= d
		else: s.x += dx / d * speed; s.y += dy / d * speed; speed = 0
	s.anim = "run" if s.get("running") else "walk"
	return s.path.is_empty()

func run_cur(s, dtm: float) -> void:
	var it: Dictionary = s.cur; var steps: Array = it.steps
	if it.si >= steps.size():
		var def = ACT[it.id]
		if def.has("end"): def.end.call(s, it)
		finish_cleanup(s, it); s.cur = null; s.anim = "idle"
		if def.has("ev"): fire_event(s, def.ev)
		return
	var st_: Dictionary = steps[it.si]; var lot = G.curLot()
	if st_.has("go"):
		if not it.get("pathed"):
			it.pathed = true; var goals = []
			match st_.go:
				"obj":
					var o = cur_lot_obj(st_.get("objId", it.get("objId")))
					if not o: return fail_act(s, "couldn't find that object.")
					var si: int = st_.slot if st_.has("slot") else Lots.free_slot(o, s.id)
					if si < 0: return fail_act(s, "can't — the %s is in use." % Lots.obj_def(o).get("name", "object"))
					if not o.has("users"): o.users = []
					while o.users.size() <= si: o.users.append(null)
					o.users[si] = s.id; it.objId = o.id; it.slot = si
					var info = Lots.slot_info(lot, o, si); it.info = info
					if info.tiles.is_empty(): return fail_act(s, "can't reach the %s." % Lots.obj_def(o).get("name", "object"))
					goals = info.tiles
				"sim":
					var t = G.sim_by_id(st_.get("simId", it.get("target")))
					if not t or t.lotId != s.lotId or t.get("offlot") or t.get("atWork"): return fail_act(s, "couldn't find them.")
					var tx = int(floor(t.x)); var ty = int(floor(t.y))
					goals = [[tx + 1, ty], [tx - 1, ty], [tx, ty + 1], [tx, ty - 1], [tx + 1, ty + 1], [tx - 1, ty - 1], [tx + 1, ty - 1], [tx - 1, ty + 1]].filter(func(g): return Lots.walkable(lot, g[0], g[1]))
					if Vector2(t.x - s.x, t.y - s.y).length() < 1.6: goals = [[int(floor(s.x)), int(floor(s.y))]]
					if goals.is_empty(): return fail_act(s, "couldn't get close enough.")
				"pet":
					var p = G.pet_by_id(st_.get("petId", it.get("pet")))
					if not p or p.lotId != s.lotId: return fail_act(s, "couldn't find the pet.")
					var tx = int(floor(p.x)); var ty = int(floor(p.y))
					goals = [[tx + 1, ty], [tx - 1, ty], [tx, ty + 1], [tx, ty - 1]].filter(func(g): return Lots.walkable(lot, g[0], g[1]))
					if Vector2(p.x - s.x, p.y - s.y).length() < 1.5: goals = [[int(floor(s.x)), int(floor(s.y))]]
				"tile": goals = [[int(st_.x), int(st_.y)]]
				"entry":
					var e = Lots.entry_point(lot); goals = [e, [e[0] - 1, e[1]], [e[0] + 1, e[1]]]
			var p2 = Lots.find_path(lot, s.x, s.y, goals)
			if p2 == null: return fail_act(s, "can't get there — the route is blocked.")
			set_path(s, p2); it.dest = p2[p2.size() - 1]
		if move_along(s, dtm):
			it.pathed = false
			if st_.go == "obj" and it.get("info"):
				var info: Dictionary = it.info; var o = cur_lot_obj(it.objId); var def: Dictionary = Lots.obj_def(o) if o else {}
				s.face = info.face
				if info.get("faceC") and o: var oc = Lots.obj_center(o); s.face = atan2(oc.x - s.x, oc.y - s.y)
				if info.on:
					s.sitAt = [s.x, s.y]
					var sx: float = info.stand.x; var sy: float = info.stand.y
					if info.get("lie"):
						sx += sin(info.face) * .85; sy += cos(info.face) * .85
						s.lift = .5 if def.get("bed") else (.3 if o.type == "bathtub" else .52)
					elif def.get("seat") or def.get("seatH"):
						sx -= sin(info.face) * .08; sy -= cos(info.face) * .08
						s.seatH = def.get("seatH", .72 if o.type == "stool_bar" else (.28 if o.type == "beanbag" else .45))
					elif o.type in ["treadmill", "yoga_mat", "dance_floor"]: s.lift = .2 if o.type == "treadmill" else .02
					s.x = sx; s.y = sy
			if st_.go == "sim":
				var t = G.sim_by_id(st_.get("simId", it.get("target")))
				if t: s.face = atan2(t.x - s.x, t.y - s.y)
			if st_.go == "pet":
				var p = G.pet_by_id(st_.get("petId", it.get("pet")))
				if p: s.face = atan2(p.x - s.x, p.y - s.y)
			it.si += 1
		return
	if st_.has("fn"):
		var r = st_.fn.call(s, it)
		if r is String and r == "fail": return fail_act(s)
		if r is String and r == "wait": return
		it.si += 1; it.t = 0.0; return
	if st_.has("do"):
		if it.has("pendingOutfit"): s.outfitCat = it.pendingOutfit; it.erase("pendingOutfit")
		s.anim = st_.do.call(s, it) if st_.do is Callable else st_.do
		if st_.has("mini"): s.miniGame = st_.mini
		if st_.has("bubble") and (is_playable(s) or it.id == "social"): s.bubble = st_.bubble; s.bubbleUntil = G.S.t + 2
		if st_.get("sleeping"): it.sleeping = true
		if st_.get("face"):
			var t = G.sim_by_id(it.get("target"))
			if t: s.face = atan2(t.x - s.x, t.y - s.y)
		it.t += dtm; var h = dtm / 60.0
		var gat = G.S.get("gathering")
		if st_.has("rate"):
			for k in st_.rate:
				var v: float = st_.rate[k]
				if k == "fun" and gat and gat.get("perks", []).has("fun") and gat.members.has(s.id): v *= 1.3
				if s.needs.has(k): s.needs[k] = clampf(s.needs[k] + v * h * float(s.get("_rateMul", 1.0)), 0, 100)
		if st_.has("skill"): gain_skill(s, st_.skill[0], st_.skill[1], dtm)
		if st_.has("skill2"): gain_skill(s, st_.skill2[0], st_.skill2[1], dtm)
		if st_.has("workout"): body_change(s, dtm, st_.workout); s.stats.workedOutToday = 1
		if st_.has("fx"): st_.fx.call(s, it, dtm)
		var dur = st_.get("dur")
		if dur is Callable: dur = dur.call(s, it)
		if (dur and it.t >= dur) or (st_.has("until") and st_.until.call(s, it)):
			it.si += 1; it.t = 0.0
			if st_.has("after"): st_.after.call(s, it)
		return
	it.si += 1

func sim_tick(s, dtm: float) -> void:
	if s.get("dead"): return
	if s.get("offlot") or s.get("lotId") != G.S.lotId: offlot_tick(s, dtm); return
	if s.get("atWork"): decay_needs(s, dtm); return
	decay_needs(s, dtm)
	if s.age == "baby": Acts.baby_tick(s, dtm); return
	if s.get("socialUntil", 0) > G.S.t:
		var t = G.sim_by_id(s.get("socialWith"))
		if t: s.face = atan2(t.x - s.x, t.y - s.y)
		s.anim = s.get("socialAnim", "talk2"); return
	if s.get("cur") and not s.cur.get("sleeping") and G.S.settings.freeWill and not s.cur.get("crit") and not (s.cur.id in ["go_work", "leave_lot"]) and not s.get("miniActive"):
		var crit = null
		for k in ["bladder", "hunger", "energy"]:
			if s.needs[k] < (8 if k == "energy" else 14): crit = k; break
		var def = ACT.get(s.cur.id)
		if crit and not (def and def.get("adv", {}).get(crit, 0) > 0) and not (s.cur.id == "eat" and crit == "hunger"):
			cancel_cur(s); s.idleT = 0.0; autonomy(s, true)
	if s.get("cur") == null and s.queue.size(): start_next(s)
	if s.get("cur") != null: run_cur(s, dtm); return
	s.anim = "idle"; s.idleT = s.get("idleT", 0.0) + dtm
	var playable = is_playable(s)
	var wait_t = (6.0 if s.id == G.S.get("selId") else 2.5) if playable else .8
	if (s.get("autonomy", true) or not playable) and (G.S.settings.freeWill or not playable) and s.idleT > wait_t:
		s.idleT = 0.0; autonomy(s)

func offlot_tick(s, dtm: float) -> void:
	if s.get("atWork"): decay_needs(s, dtm); return
	var h = dtm / 60.0
	for k in s.needs: s.needs[k] = clampf(s.needs[k] + (70 - s.needs[k]) * .08 * h, 0, 100)
	if s.age == "baby":
		for k in s.needs: s.needs[k] = clampf(s.needs[k] + (60 - s.needs[k]) * .2 * h, 0, 100)

# ---------- autonomy ----------
func need_urgency(v: float) -> float:
	var d = (100.0 - v) / 100.0; return d * d * 3.2 + d * .4

func autonomy(s, urgent := false) -> void:
	var lot = G.curLot()
	if not lot: return
	var cands = []
	var gat = G.S.get("gathering")
	var pref_of = func(tags) -> float:
		var m = 1.0
		for t in s.traits:
			var p = D.TRAITS.get(t, {}).get("pref")
			if p and tags: for tg in tags: if p.has(tg): m *= p[tg]
		return m
	var near_sims: Array = G.S.sims.filter(func(o): return o != s and o.get("lotId") == lot.id and not o.get("offlot") and not o.get("atWork") and not o.get("dead") and o.age != "baby")
	for o in lot.objects:
		var d = Lots.obj_def(o)
		if d.is_empty() or not d.has("acts"): continue
		var c = Lots.obj_center(o); var dist = Vector2(c.x - s.x, c.y - s.y).length()
		for aid in d.acts:
			var a = ACT.get(aid)
			if a == null or a.get("noAuto") or not a.has("adv"): continue
			if a.has("ages") and not a.ages.has(s.age): continue
			if a.has("cond"):
				var r = a.cond.call(s, o, {"auto": true})
				if not (r == null or (r is bool and r)): continue
			if Lots.free_slot(o, s.id) < 0: continue
			if not is_playable(s) and a.get("cost"): continue
			var sc = 0.0
			for k in a.adv: sc += a.adv[k] * need_urgency(s.needs.get(k, 50.0))
			sc += a.get("base", 0.0)
			sc *= pref_of.call(a.get("tags", []))
			var tags: Array = a.get("tags", [])
			if gat and gat.members.has(s.id) and tags.any(func(t): return gat.tags.has(t)): sc *= 2.2
			if s.emotion == "energized" and tags.has("fitness"): sc *= 1.5
			if s.emotion == "inspired" and tags.has("creative"): sc *= 1.5
			if s.emotion == "focused" and tags.has("logic"): sc *= 1.5
			if s.emotion == "playful" and tags.has("fun"): sc *= 1.3
			sc = sc / (1 + dist * .06) * G.rand(.75, 1.25)
			if sc > .5: cands.append([sc, aid, o])
	if near_sims.size() and s.age != "baby":
		for t in near_sims:
			if t.get("cur") and t.cur.get("sleeping"): continue
			var r = G.rel(s.id, t.id)
			var sc = 22 * need_urgency(s.needs.social) * (1.6 if has_trait(s, "outgoing") else (.5 if has_trait(s, "loner") else 1.0)) * (1 + maxf(0, r.f) / 100.0)
			sc /= (1 + Vector2(t.x - s.x, t.y - s.y).length() * .08)
			cands.append([sc * G.rand(.7, 1.3), "social", t])
	for p in G.S.pets:
		if p.get("lotId") == lot.id and not p.get("offlot") and (p.hh == s.hh or not is_playable(s)):
			cands.append([10 * need_urgency(s.needs.fun) * (2.0 if has_trait(s, "cat_lover" if p.kind == "cat" else "dog_lover") else 1.0) * G.rand(.5, 1.2), "pet", p])
	if s.get("visitUntil") and G.S.t > s.visitUntil: queue_act(s, "leave_lot", {"auto": true}); return
	if cands.is_empty(): wander(s); return
	cands.sort_custom(func(a, b): return a[0] > b[0])
	var pickc: Array = cands[0 if randf() < .7 else mini(cands.size() - 1, G.rint(0, 2))]
	if pickc[1] == "social":
		var sid = Acts.pick_social_auto(s, pickc[2])
		if sid: Acts.queue_social(s, pickc[2], sid, true)
		return
	if pickc[1] == "pet": queue_act(s, G.choice(["pet_pet", "play_pet"]), {"pet": pickc[2].id, "auto": true}); return
	var a = ACT[pickc[1]]
	var opts = {"objId": pickc[2].id, "auto": true, "front": urgent, "crit": urgent}
	if a.has("autoOpts"): opts.merge(a.autoOpts.call(s, pickc[2]), true)
	queue_act(s, pickc[1], opts)

func wander(s) -> void:
	var t = Lots.random_free_tile(G.curLot(), [s.x, s.y], 4)
	queue_act(s, "goto", {"x": t[0], "y": t[1], "auto": true, "label": "Wander"})

func spawn_dyn(lot, type: String, x: int, y: int, state := {}, z = null) -> Variant:
	if not Lots.in_lot(lot, x, y): return null
	var o = {"id": G.uid(), "type": type, "x": x, "y": y, "rot": 0, "v": 0, "users": [], "state": state}
	if z != null: o.z = z
	lot.objects.append(o); Lots.rebuild_occ(lot); G.emit_ev("obj_added", [lot, o]); return o
func despawn_obj(lot, o) -> void: Lots.remove_obj(lot, o); G.emit_ev("obj_removed", [lot, o])
func nearest_obj(lot, s, pred: Callable) -> Variant:
	var best = null; var bd = 1e9
	for o in lot.objects:
		if not pred.call(o): continue
		var c = Lots.obj_center(o); var d = Vector2(c.x - s.x, c.y - s.y).length()
		if d < bd: bd = d; best = o
	return best
func free_surface_near(lot, x: float, y: float) -> Variant:
	var best = null; var bd = 1e9
	for k in lot.surf:
		var p: PackedStringArray = k.split(","); var sx = int(p[0]); var sy = int(p[1])
		var taken = false
		for o in lot.objects:
			var dd = Lots.obj_def(o)
			if (dd.get("food") or o.type == "dirty" or dd.get("onSurface")) and int(o.x) == sx and int(o.y) == sy: taken = true; break
		if taken: continue
		var d = Vector2(sx - x, sy - y).length()
		if d < bd and d < 8: bd = d; best = [sx, sy]
	return best

# ---------- events, whims, aspirations ----------
const WHIMS := [
	{"ev": "social", "n": "Chat with someone", "i": "💬", "pts": 100}, {"ev": "eat", "n": "Eat a good meal", "i": "🍽️", "pts": 100}, {"ev": "workout", "n": "Work out", "i": "🏋️", "pts": 150},
	{"ev": "tv", "n": "Watch TV", "i": "📺", "pts": 80}, {"ev": "joke", "n": "Tell a joke", "i": "😂", "pts": 120}, {"ev": "flirt", "n": "Flirt with someone", "i": "😘", "pts": 150},
	{"ev": "cook", "n": "Cook a meal", "i": "🍳", "pts": 150}, {"ev": "read", "n": "Read a book", "i": "📖", "pts": 120}, {"ev": "dance", "n": "Dance", "i": "💃", "pts": 150},
	{"ev": "paint", "n": "Paint something", "i": "🎨", "pts": 150}, {"ev": "shower", "n": "Take a shower", "i": "🚿", "pts": 80}, {"ev": "hug", "n": "Hug someone", "i": "🤗", "pts": 120},
	{"ev": "pet", "n": "Play with a pet", "i": "🐾", "pts": 120}, {"ev": "outfit", "n": "Change outfits", "i": "👗", "pts": 80}, {"ev": "travel", "n": "Go somewhere fun", "i": "🚗", "pts": 150},
	{"ev": "music", "n": "Play music", "i": "🎵", "pts": 150}, {"ev": "games", "n": "Play a game", "i": "🎮", "pts": 120}, {"ev": "garden", "n": "Do some gardening", "i": "🌱", "pts": 120},
]
func refresh_whims(s) -> void:
	while s.whims.size() < 2:
		var w: Dictionary = G.choice(WHIMS)
		if not s.whims.any(func(x): return x.ev == w.ev): s.whims.append(w.duplicate())
func fire_event(s, ev: String) -> void:
	if not is_playable(s): return
	for i in s.whims.size():
		if s.whims[i].ev == ev:
			var w: Dictionary = s.whims[i]; s.sat += w.pts; s.whims.remove_at(i)
			add_moodlet(s, "happy", 1, 180, "Fulfilled a Want", "whim"); G.notify("%s fulfilled a want: %s (+%d pts)" % [s.first, w.n, w.pts], "✨", s.id); G.emit_ev("sfx", ["whim"]); refresh_whims(s)
			break
	var gat = G.S.get("gathering")
	if gat and gat.members.has(s.id) and gat.tags.has(ev):
		for c in G.S.clubs:
			if c.id == gat.club: c.points += 15
func check_aspiration(s) -> void:
	var asp = D.ASP.get(s.asp)
	if asp == null or s.aspMs >= asp.ms.size(): return
	var goals: Array = asp.ms[s.aspMs]
	if goals.all(func(g): return G.truthy(g[1].call(s))):
		s.aspMs += 1; var pts: int = 400 + s.aspMs * 250; s.sat += pts; add_moodlet(s, "confident", 2, 480, "Milestone Reached")
		G.notify("%s completed an aspiration milestone in %s! +%d satisfaction" % [s.first, asp.n, pts], "🏆", s.id); G.emit_ev("sfx", ["level"])
		if s.aspMs >= asp.ms.size():
			G.notify("🎉 %s completed the %s aspiration!" % [s.first, asp.n], "🌟", s.id); G.bump(s, "aspDone")
