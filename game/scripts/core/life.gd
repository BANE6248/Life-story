extends Node
## World creation, time, careers, NPCs, travel, clubs (port of legacy life.js).

signal lot_entered(lot)
signal daily_tick
const STREETS := ["Willow Creek Ln", "Magnolia Promenade", "Sunset Blvd", "Cherry Blossom Ct", "Rosewood Dr", "Maple Hollow", "Bluebell Way", "Ivy Terrace"]

func new_world() -> Array:
	G.S = {"version": 4, "nextId": 1, "t": 1 * G.DAY + 8 * 60.0, "speed": 1, "sims": [], "pets": [], "hhs": [], "lots": [], "rels": {}, "clubs": [], "log": [], "activeHH": null, "lotId": null, "selId": null,
		"settings": {"freeWill": true, "aging": "normal", "sound": true, "quality": 1, "autosave": true, "minigames": true}, "gathering": null, "lastHour": -1, "lastDay": -1}
	G.sim_map.clear()
	var homes = []
	for i in 6:
		var l = Lots.new_lot({"name": "%d %s" % [G.rint(10, 990), STREETS[i]], "type": "home", "w": 20, "h": 16})
		if i < 4 or i == 5: Lots.tpl_starter(l, i)
		l.forSale = true; G.S.lots.append(l); homes.append(l)
	homes[4].basePrice = 5000; homes[4].name += " (Empty Lot)"
	for v in [["gym", "Iron Grace Fitness"], ["club", "Velvet Neon Club"], ["park", "Magnolia Park"], ["cafe", "The Daily Bloom Café"], ["shop", "Chic Boutique"], ["library", "Rosewood Library"], ["lounge", "The Gilded Lounge"]]:
		var l = Lots.new_lot({"name": v[1], "type": v[0], "w": 24, "h": 18}); Lots.tpl_venue(l, v[0]); G.S.lots.append(l)
	var fam = func(lot, spec: Array) -> Dictionary:
		var h = {"id": G.uid(), "name": "", "funds": G.rint(8000, 40000), "members": [], "lotId": lot.id if lot else null, "inv": [], "bills": []}
		G.S.hhs.append(h)
		if lot: lot.ownerHH = h.id; lot.forSale = false
		var last: String = G.choice(D.SURNAMES); h.name = last; var ms = []
		for sp in spec:
			var s = Sim.make_sim({"gender": sp[0], "age": sp[1], "last": last, "hh": h.id}); h.members.append(s.id); ms.append(s)
			s.homeLot = lot.id if lot else null; s.offlot = true
			s.job = {"id": G.choice(adult_careers()), "lvl": G.rint(0, 5), "perf": 0} if Sim.is_adultish(s) and randf() < .8 else null
			if s.age in ["child", "teen"]: s.school = {"perf": G.rint(0, 40), "hw": 0}
		var adults: Array = ms.filter(func(x): return Sim.is_adultish(x)); var kids: Array = ms.filter(func(x): return not Sim.is_adultish(x))
		if adults.size() >= 2: G.rel(adults[0].id, adults[1].id).merge({"met": true, "f": G.rint(50, 90), "r": G.rint(50, 95), "married": true, "partner": true}, true)
		for k in kids:
			k.parents = adults.slice(0, 2).map(func(a): return a.id)
			for a in adults: G.rel(a.id, k.id).merge({"met": true, "f": G.rint(50, 90)}, true)
		for i in kids.size():
			for j in range(i + 1, kids.size()): G.rel(kids[i].id, kids[j].id).merge({"met": true, "f": G.rint(20, 80)}, true)
		if adults.size() == 2 and randf() < .3: var r = G.rel(adults[0].id, adults[1].id); r.married = false; r.partner = true
		return h
	fam.call(homes[1], [["f", "adult"], ["m", "adult"], ["f", "child"], ["m", "teen"]])
	fam.call(homes[2], [["f", "ya"], ["f", "ya"]])
	fam.call(homes[3], [["m", "elder"], ["f", "elder"]])
	fam.call(homes[5], [["f", "ya"], ["m", "ya"], ["f", "child"]])
	for i in 12: fam.call(null, [["f" if randf() < .6 else "m", G.choice(["ya", "ya", "adult", "teen", "elder"])]])
	var npcs: Array = G.S.sims.duplicate()
	for i in 40:
		var a = G.choice(npcs); var b = G.choice(npcs)
		if a == b or a.hh == b.hh: continue
		var r = G.rel(a.id, b.id); r.met = true; r.f = clampf(r.f + G.rint(-20, 50), -100, 100)
	Acts.make_pet("dog", {"hh": G.S.hhs[0].id, "lotId": homes[1].id, "offlot": true}); Acts.make_pet("cat", {"hh": G.S.hhs[1].id, "lotId": homes[2].id, "offlot": true})
	var club = func(name, icon, color, venue, acts, n):
		var pool: Array = npcs.filter(func(s): return s.age != "child"); pool.shuffle()
		var members: Array = pool.slice(0, n).map(func(s): return s.id)
		G.S.clubs.append({"id": G.uid(), "name": name, "icon": icon, "color": color, "venue": venue, "acts": acts, "members": members, "leader": members[0], "points": G.rint(0, 100), "perks": []})
	club.call("Iron Sisters", "🏋️", "#e04070", "gym", ["workout", "social"], 4); club.call("Bookworm Society", "📚", "#6a5ab0", "library", ["read", "chess"], 4)
	club.call("Night Owls", "🦉", "#3a3a8a", "club", ["dance", "drink", "social"], 5); club.call("Art Collective", "🎨", "#e08a30", "park", ["paint", "music"], 3); club.call("Gourmet Guild", "🍝", "#3a8a5a", "cafe", ["cook", "social"], 3)
	return homes

func adult_careers() -> Array: return D.CAREERS.keys().filter(func(c): return not D.CAREERS[c].get("teen"))

func create_player_household(sims: Array, name: String) -> Dictionary:
	var h = {"id": G.uid(), "name": name, "funds": 25000, "members": [], "lotId": null, "inv": [], "bills": [], "player": true}
	G.S.hhs.append(h); G.S.activeHH = h.id
	for s in sims:
		s.hh = h.id; h.members.append(s.id)
		if not G.sim_map.has(int(s.id)): G.S.sims.append(s); G.sim_map[int(s.id)] = s
		Sim.refresh_whims(s)
		if s.age in ["child", "teen"]: s.school = {"perf": 0, "hw": 0}
	return h

func move_household_to(h: Dictionary, lot: Dictionary) -> bool:
	var cost = Lots.worth(lot)
	if h.funds < cost and lot.ownerHH != h.id: return false
	if h.get("lotId") != null:
		var old = G.lot_by_id(h.lotId)
		if old: h.funds += int(round(Lots.worth(old) * .9)); old.ownerHH = null; old.forSale = true
	if lot.ownerHH != h.id: h.funds -= cost
	lot.ownerHH = h.id; lot.forSale = false; h.lotId = lot.id
	for id in h.members: G.sim_by_id(id).homeLot = lot.id
	for p in G.S.pets: if p.hh == h.id: p.lotId = lot.id
	return true

# ---------- travel ----------
## give a baby a crib on its home lot: a free one if there is one, else a new crib indoors next to a bed
func ensure_crib(baby, lot) -> void:
	if baby.get("cribId") != null:
		for o in lot.objects: if int(o.id) == int(baby.cribId) and Lots.obj_def(o).get("crib"): return
	var crib = null
	for o in lot.objects:
		if Lots.obj_def(o).get("crib") and not Acts.baby_in_crib(o): crib = o; break
	if not crib:
		var near := [lot.w / 2.0, lot.h / 2.0]
		for o in lot.objects: if Lots.obj_def(o).get("bed"): var bc := Lots.obj_center(o); near = [bc.x, bc.y]; break
		var best = null; var bd := 1e9
		for y in lot.h:
			for x in lot.w:
				var cand := {"id": -1, "type": "crib", "x": x, "y": y, "rot": 0}
				if Lots.can_place(lot, cand) != null: continue
				var indoor: bool = lot.floors[y * lot.w + x] != Lots.NONE and lot.floors[y * lot.w + x]
				var d := Vector2(x + .5 - near[0], y + .5 - near[1]).length() + (0.0 if indoor else 50.0)
				if d < bd and d > 1.2: bd = d; best = [x, y]
		if best == null: best = Lots.random_free_tile(lot)
		crib = Lots.add_obj(lot, "crib", best[0], best[1], 0, 0); G.emit_ev("obj_added", [lot, crib])
	baby.cribId = crib.id; var c = Lots.obj_center(crib); baby.x = c.x; baby.y = c.y

func enter_lot(lot: Dictionary, travelers: Array, opts := {}) -> void:
	var prev = G.S.lotId; var h = G.hh_by_id(G.S.activeHH)
	for s in G.S.sims:
		if s.hh == h.id and s.age == "baby":
			s.lotId = s.get("homeLot", h.lotId); s.offlot = lot.id != s.lotId
			if not s.offlot: ensure_crib(s, lot)
			continue
		if s.hh == h.id:
			Sim.cancel_all(s); s.socialUntil = 0
			if travelers.has(s.id):
				s.lotId = lot.id; s.offlot = false; var e = Lots.random_free_tile(lot, Lots.entry_point(lot), 2); s.x = e[0] + .5; s.y = e[1] + .5; s.atLot = lot.id
			else: s.lotId = s.get("homeLot"); s.offlot = true
		elif s.get("lotId") == prev and prev != lot.id:
			s.lotId = null; s.offlot = true; s.visitUntil = 0; Sim.cancel_all(s)
	for p in G.S.pets:
		if p.hh == h.id:
			p.offlot = lot.id != h.lotId
			if not p.offlot: var t = Lots.random_free_tile(lot); p.x = t[0] + .5; p.y = t[1] + .5; p.lotId = lot.id
		elif p.get("lotId") == lot.id:
			p.offlot = false; var t = Lots.random_free_tile(lot); p.x = t[0] + .5; p.y = t[1] + .5
		else: p.offlot = true
	G.S.lotId = lot.id
	var oc: String = {"gym": "athletic", "club": "party", "lounge": "party"}.get(lot.type, "everyday")
	for id in travelers:
		var s = G.sim_by_id(id)
		if s.age != "baby": s.outfitCat = oc
		if lot.type == "club": G.bump(s, "visit_club")
		if lot.type != "home": Sim.fire_event(s, "travel")
	if lot.type == "home" and lot.get("ownerHH") != null and lot.ownerHH != G.S.activeHH:
		var oh = G.hh_by_id(lot.ownerHH)
		for id in oh.members:
			var s = G.sim_by_id(id)
			if s.get("atWork") or s.get("dead"): continue
			s.lotId = lot.id; s.offlot = false; var t = Lots.random_free_tile(lot, [10, 6], 5); s.x = t[0] + .5; s.y = t[1] + .5
	if lot.type != "home": populate_venue(lot, true)
	if opts.get("date"):
		var d = G.sim_by_id(opts.date)
		if d:
			var t0 = G.sim_by_id(travelers[0]); d.lotId = lot.id; d.offlot = false; d.x = t0.x + 1; d.y = t0.y; d.visitUntil = G.S.t + 300; d.dateWith = travelers[0]
	var gat = G.S.get("gathering")
	if gat and gat.lotId == lot.id:
		for id in gat.members:
			var s = G.sim_by_id(id)
			if s.hh == G.S.activeHH or s.get("dead") or s.get("atWork"): continue
			s.lotId = lot.id; s.offlot = false; var t = Lots.random_free_tile(lot); s.x = t[0] + .5; s.y = t[1] + .5; s.visitUntil = gat.end
	if not travelers.has(G.S.selId): G.S.selId = travelers[0]
	lot_entered.emit(lot)

func travel_time(h) -> int:
	var home = G.lot_by_id(h.get("lotId"))
	return 15 if home and home.objects.any(func(o): return D.OBJ.get(o.type, {}).get("car")) else 30
func go_to(lot: Dictionary, travelers: Array, opts := {}) -> void:
	var h = G.hh_by_id(G.S.activeHH); var tt = travel_time(h)
	if tt == 30: h.funds -= 15
	advance_time(tt); enter_lot(lot, travelers, opts)
	G.notify("Arrived at %s." % lot.name, D.LOT_TYPES.get(lot.type, {}).get("i", "📍"))

func populate_venue(lot: Dictionary, initial: bool) -> void:
	var present: Array = G.S.sims.filter(func(s): return s.get("lotId") == lot.id and not s.get("offlot") and s.hh != G.S.activeHH)
	var want: int = {"gym": 6, "club": 9, "park": 7, "cafe": 6, "shop": 4, "library": 5, "lounge": 7}.get(lot.type, 5)
	var hr = G.hour_of(G.S.t); var busy = (1.0 if hr > 19 or hr < 3 else .3) if lot.type == "club" else (1.0 if hr > 7 and hr < 22 else .3)
	var n = int(round(want * busy)) - present.size()
	if n <= 0: return
	var pool: Array = G.S.sims.filter(func(s): return s.hh != G.S.activeHH and not s.get("dead") and s.age != "baby" and not s.get("atWork") and (s.get("lotId") == null or s.get("offlot")) and (not (s.age in ["child", "teen"]) if lot.type == "club" else true))
	pool.shuffle()
	for s in pool.slice(0, n):
		s.lotId = lot.id; s.offlot = false; var t = Lots.random_free_tile(lot) if initial else Lots.entry_point(lot); s.x = t[0] + .5; s.y = t[1] + .5
		s.visitUntil = G.S.t + G.rint(120, 360); Sim.cancel_all(s)
		s.outfitCat = {"gym": "athletic", "club": "party", "lounge": "party"}.get(lot.type, "everyday")
		for k in s.needs: s.needs[k] = G.rand(45, 90)

# ---------- time ----------
func advance_time(mins: float) -> void:
	for s in G.S.sims:
		if s.get("dead"): continue
		for k in s.needs: s.needs[k] = clampf(s.needs[k] - Sim.DECAY[k] * mins / 60.0 * .6, 0, 100)
	G.S.t += mins

func simulate(dtm: float) -> void:
	var steps = int(ceil(dtm / 1.0)); var d = dtm / steps
	for i in steps:
		G.S.t += d
		for s in G.S.sims: Sim.sim_tick(s, d)
		for p in G.S.pets: Acts.pet_tick(p, d)
		minute_checks()

func minute_checks() -> void:
	var hr = int(G.S.t / 60); var day = G.day_of(G.S.t)
	if hr != G.S.lastHour: G.S.lastHour = hr; hourly()
	if day != G.S.lastDay:
		if G.S.lastDay >= 0: daily()
		G.S.lastDay = day
	for s in G.S.sims:
		if s.get("returnAt", 0) and G.S.t >= s.returnAt:
			s.returnAt = 0; s.offlot = false; s.jogging = false; var lot = G.curLot()
			if lot and s.get("lotId") == lot.id:
				var e = Lots.entry_point(lot); s.x = e[0] + .5; s.y = e[1] + .5
				if s.outfitCat == "athletic" and lot.type != "gym": s.outfitCat = "everyday"
		if s.get("atWork") and G.S.t >= s.workEnd: return_from_work(s)
	for p in G.S.pets:
		if p.get("returnAt", 0) and G.S.t >= p.returnAt:
			p.returnAt = 0; p.offlot = false; var e = Lots.entry_point(G.curLot()); p.x = e[0] + .5; p.y = e[1] + .5
	for s in G.S.sims:
		if G.S.t - float(s.get("_emoT", -99)) > 1: s._emoT = G.S.t; Sim.compute_emotion(s)

func hourly() -> void:
	var h = int(G.hour_of(G.S.t)); var d = G.dow(G.S.t); var lot = G.curLot()
	for s in G.S.sims:
		if s.get("dead"): continue
		if s.get("job") and not s.get("atWork"):
			var c: Dictionary = D.CAREERS[s.job.id]
			if c.days.has(d):
				if h == c.start - 1 and Sim.is_playable(s): G.notify("%s has work in 1 hour (%s)." % [s.first, c.n], c.i, s.id)
				if h == c.start: send_to_work(s, c.len * 60, false)
		if s.get("school") and not s.get("atWork") and d >= 1 and d <= 5:
			if h == 7 and Sim.is_playable(s): G.notify("%s's school bus comes at 8 AM." % s.first, "🚌", s.id)
			if h == 8: send_to_work(s, 7 * 60, true)
		if Sim.is_playable(s): Sim.check_aspiration(s)
	for l in G.S.lots:
		for o in l.objects:
			if o.type == "garden" and o.get("state", {}).get("crop") != null:
				o.state.water = maxf(0, o.state.get("water", 0) - 4); o.state.grow = minf(100, o.state.get("grow", 0) + (3 if o.state.water > 20 else .5))
	if lot:
		for o in lot.objects: if o.type == "trash" and randf() < .03: o.state.full = true
		if lot.type != "home": populate_venue(lot, false)
		if lot.type == "home" and lot.get("ownerHH") == G.S.activeHH and h > 9 and h < 21 and randf() < .06: _visitor(lot)
	for s in G.S.sims: if s.get("pregnant") and G.S.t - s.pregnant.t0 >= 3 * G.DAY: give_birth(s)
	var hh = G.hh_by_id(G.S.activeHH)
	if hh and h == 9 and (d == 1 or d == 4) and hh.get("lotId") != null:
		var amt = int(round(Lots.worth(G.lot_by_id(hh.lotId)) * .007 + 40)); hh.bills.append({"amount": amt, "due": G.S.t + 3 * G.DAY})
		G.notify("New bills arrived: %s. Pay at the mailbox or via the phone." % G.fmt(amt), "🧾")
	if hh and hh.bills.any(func(b): return G.S.t > b.due) and not hh.get("powerOff"): hh.powerOff = true; G.notify("⚡ Your power has been shut off for unpaid bills!", "⚡")
	var gat = G.S.get("gathering")
	if gat and G.S.t >= gat.end:
		var c = null
		for x in G.S.clubs: if x.id == gat.club: c = x
		G.notify("The %s gathering has ended. Club points: %d" % [c.name if c else "club", c.points if c else 0], "🎪"); G.S.gathering = null
	elif gat:
		for id in gat.members:
			var s = G.sim_by_id(id)
			if s and s.get("lotId") == G.S.lotId and not s.get("offlot"): Sim.add_moodlet(s, "happy", 1, 90, "Club Belonging", "club")
	if G.S.settings.autosave and h % 6 == 0: G.save_game(G.S.get("slot", 0), true)

func _visitor(lot) -> void:
	var known: Array = G.S.sims.filter(func(s): return s.hh != G.S.activeHH and not s.get("dead") and s.get("offlot") and not s.get("atWork") and s.age != "baby" and G.S.sims.any(func(m): return m.hh == G.S.activeHH and G.has_rel(m.id, s.id) and G.rel(m.id, s.id).met))
	var pool: Array = known if known.size() else G.S.sims.filter(func(s): return s.hh != G.S.activeHH and s.get("offlot") and not s.get("dead") and s.age != "baby" and not s.get("atWork"))
	if pool.size() and G.S.sims.filter(func(s): return s.get("lotId") == lot.id and s.get("visitUntil")).size() < 3:
		var v = G.choice(pool); v.lotId = lot.id; v.offlot = false; var e = Lots.entry_point(lot); v.x = e[0] + .5; v.y = e[1] + .5; v.visitUntil = G.S.t + G.rint(90, 240)
		G.notify("%s stopped by to say hi!" % G.full_name(v), "👋")

func daily() -> void:
	var sp: float = {"short": .5, "normal": 1.0, "long": 2.5, "off": 0.0}.get(G.S.settings.aging, 1.0)
	for s in G.S.sims.duplicate():
		if s.get("dead"): continue
		Sim.daily_body(s)
		if sp > 0:
			s.ageDays += 1
			if s.ageDays >= Sim.SPAN[s.age] * sp: age_up(s)
		if s.get("job"): s.job.workedToday = false
		if Sim.is_playable(s) and randf() < .3: Sim.refresh_whims(s)
	for h in G.S.hhs:
		if h.has("royalties"):
			var tot = 0
			for r in h.royalties: tot += r.v; r.days -= 1
			h.royalties = h.royalties.filter(func(r): return r.days > 0)
			if tot:
				h.funds += tot
				if h.id == G.S.activeHH: G.notify("Book royalties: +%s" % G.fmt(tot), "📚")
	npc_daily(); daily_tick.emit()

func send_to_work(s, mins: float, school: bool) -> void:
	if s.age == "baby" or s.get("dead"): return
	var end: float = G.S.t + mins
	if s.get("lotId") == G.S.lotId and not s.get("offlot"):
		Sim.cancel_all(s); s.socialUntil = 0; Sim.queue_act(s, "go_work", {"end": end, "school": school, "front": 1})
	else: s.atWork = true; s.workEnd = end
	if not school: s.job.workedToday = true

func return_from_work(s) -> void:
	s.atWork = false; var lot = G.curLot()
	if s.get("school"):
		var hw: float = s.school.get("hw", 0)
		s.school.perf = clampf(s.school.perf + (6 if hw > 60 else -4) + (3 if s.moodVal > 0 else -2), -100, 100); s.school.hw = 0
		if Sim.is_playable(s): G.notify("%s is home from school. Grade: %s. Don't forget homework!" % [s.first, grade_of(s)], "🎒", s.id)
	elif s.get("job"):
		var c: Dictionary = D.CAREERS[s.job.id]; var pay: float = c.pay[s.job.lvl] * c.len * float(s.get("_shiftMul", 1.0)); var h = G.hh_by_id(s.hh); h.funds += pay; G.bump(s, "earned", pay)
		s.erase("_shiftMul"); s.erase("_shiftPlayed")
		var perf = 12.0 + s.moodVal * 4 + (8.0 if s.emotion in ["focused", "confident", "energized"] else 0.0) - (8.0 if s.emotion in ["sad", "angry", "tense", "uncomfortable"] else 0.0)
		if s.job.get("tone") == "hard": perf *= 1.6; s.needs.energy = clampf(s.needs.energy - 15, 0, 100); Sim.add_moodlet(s, "tense", 1, 240, "Long Day")
		if s.job.get("tone") == "slack": perf *= .3; s.needs.fun = clampf(s.needs.fun + 15, 0, 100)
		if Sim.has_trait(s, "ambitious"): perf *= 1.3
		perf += float(s.get("_shiftPerf", 0.0)); s.erase("_shiftPerf")
		s.job.perf = clampf(s.job.get("perf", 0) + perf, -100, 100)
		if Sim.is_playable(s): G.notify("%s came home from work and earned %s. Performance: %d%%" % [s.first, G.fmt(pay), int(round(s.job.perf))], "💵", s.id)
		if s.job.perf >= 100 and s.job.lvl < c.titles.size() - 1:
			var need: int = 1 + int(s.job.lvl * .8); var ok = true
			for i in c.skills.size():
				if G.skill_lvl(s, c.skills[i]) < (need if i == 0 else need / 2): ok = false
			if ok:
				s.job.lvl += 1; s.job.perf = 10; var bonus: float = c.pay[s.job.lvl] * 10; h.funds += bonus; G.bump(s, "promoted"); Sim.add_moodlet(s, "confident", 3, 720, "Got Promoted!")
				if Sim.is_playable(s): G.notify("🎉 %s was promoted to %s! Bonus %s" % [s.first, c.titles[s.job.lvl], G.fmt(bonus)], "📈", s.id); G.emit_ev("sfx", ["level"])
			elif Sim.is_playable(s): G.notify("%s is ready for promotion but needs %s skill %d+." % [s.first, " & ".join(c.skills.map(func(k): return D.SKILLS[k].n)), need], "📋", s.id)
		if s.job.perf <= -90:
			if s.job.lvl > 0:
				s.job.lvl -= 1; s.job.perf = 0
				if Sim.is_playable(s): G.notify("%s was demoted. 😞" % s.first, "📉", s.id)
			else:
				if Sim.is_playable(s): G.notify("%s was fired!" % s.first, "🔥", s.id)
				s.job = null
	if lot and s.get("lotId") == lot.id:
		var e = Lots.entry_point(lot); s.x = e[0] + .5; s.y = e[1] + .5; s.offlot = false
		if lot.type == "home": s.outfitCat = "everyday"

func grade_of(s) -> String:
	var p: float = s.school.perf if s.get("school") else 0.0
	return "A" if p >= 70 else ("B" if p >= 35 else ("C" if p >= 0 else ("D" if p >= -40 else "F")))

func pay_bills(s) -> void:
	var h = G.hh_by_id(s.hh); var tot = 0.0
	for b in h.bills: tot += b.amount
	if not tot: return
	if h.funds < tot: G.notify("Not enough money to pay all bills!", "💸"); return
	h.funds -= tot; h.bills = []
	if h.get("powerOff"): h.powerOff = false; G.notify("Power restored! ⚡", "💡")
	G.notify("Paid %s in bills." % G.fmt(tot), "🧾")

func age_up(s, cake := false) -> void:
	var nx = Sim.NEXT_AGE[s.age]
	if nx == null:
		if not cake: die(s, "old age")
		return
	s.age = nx; s.ageDays = 0
	if nx == "child":
		s.cribId = null; s.outfits = Looks.random_outfits(s.gender, "child"); s.school = {"perf": 20, "hw": 0}; s.traits = [G.choice(D.TRAITS.keys())]
		var nl = Looks.random_look(s.gender, "child"); nl.skin = s.look.skin; nl.eye = s.look.eye; s.look = nl; s.fat = s.look.fat; s.muscle = s.look.muscle
		var lot = G.curLot()
		if lot and s.get("lotId") == lot.id: var t = Lots.random_free_tile(lot, [s.x, s.y], 3); s.x = t[0] + .5; s.y = t[1] + .5
	if nx == "teen" and s.traits.size() < 2: s.traits.append(G.choice(D.TRAITS.keys().filter(func(t): return not s.traits.has(t))))
	if nx == "ya":
		s.school = null
		if s.traits.size() < 3: s.traits.append(G.choice(D.TRAITS.keys().filter(func(t): return not s.traits.has(t))))
		if s.get("job") and D.CAREERS[s.job.id].get("teen"): s.job = null
		s.outfits = Looks.random_outfits(s.gender, "ya")
	if nx == "teen": s.outfits = Looks.random_outfits(s.gender, "teen")
	if nx == "elder" and randf() < .6: s.look.hair.c1 = G.choice(["#e8e4e0", "#c8c8c8", "#9a9a9e"])
	Sim.add_moodlet(s, "happy", 2, 600, "Birthday!")
	var an: String = Sim.AGE_N[nx]
	G.notify("🎂 %s grew up into %s %s!" % [s.first, "an" if an[0] in "AEIOU" else "a", an], "🎂", s.id); G.emit_ev("sfx", ["level"]); G.emit_ev("sim_changed", [s])

func die(s, why: String) -> void:
	s.dead = true; G.notify("🕊️ %s has passed away (%s)." % [G.full_name(s), why], "🕊️", s.id)
	var h = G.hh_by_id(s.hh)
	if h: h.members = h.members.filter(func(m): return m != s.id)
	for k in G.S.rels:
		var ab: PackedStringArray = k.split("_"); var a = int(ab[0]); var b = int(ab[1])
		if a == s.id or b == s.id:
			var o = G.sim_by_id(b if a == s.id else a)
			if o and G.S.rels[k].f > 30 and not o.get("dead"): Sim.add_moodlet(o, "sad", 3 if G.S.rels[k].f > 70 else 2, 2880, "Grieving " + s.first)
	var lot = G.curLot()
	if lot and s.get("lotId") == lot.id and h and h.get("lotId") == lot.id:
		var t = Lots.random_free_tile(lot, [s.x, s.y], 2); Sim.spawn_dyn(lot, "urn", t[0], t[1])
	if G.S.selId == s.id:
		G.S.selId = null
		if h:
			for m in h.members:
				var x = G.sim_by_id(m)
				if x and not x.get("dead"): G.S.selId = x.id; break
	if h and h.id == G.S.activeHH and h.members.is_empty(): G.emit_ev("ui", ["game_over"])

func give_birth(mom) -> void:
	var dad = G.sim_by_id(mom.pregnant.partner); mom.pregnant = null; var h = G.hh_by_id(mom.hh)
	var g = "f" if randf() < .5 else "m"
	var parents = [mom.id]; if dad: parents.append(dad.id)
	var baby = Sim.make_sim({"gender": g, "age": "baby", "last": mom.last, "hh": h.id, "parents": parents, "lotId": mom.lotId, "offlot": mom.get("offlot", false)})
	var src = dad if dad and randf() < .5 else mom
	baby.look.skin = src.look.skin; baby.look.eye = (dad if dad and randf() < .5 else mom).look.eye; baby.look.hair.c1 = (dad if dad and randf() < .5 else mom).look.hair.c1
	h.members.append(baby.id); baby.homeLot = h.lotId
	for p in [mom, dad]:
		if p: G.rel(p.id, baby.id).merge({"met": true, "f": 60}, true); Sim.add_moodlet(p, "happy", 3, 1440, "New Baby!")
	var lot = G.lot_by_id(h.lotId)
	if lot: ensure_crib(baby, lot)
	G.notify("👶 %s had a baby %s named %s! Care for them at the crib." % [mom.first, "girl" if g == "f" else "boy", baby.first], "👶", mom.id); G.emit_ev("sfx", ["level"])
	if h.id == G.S.activeHH: G.emit_ev("ui", ["name_baby", baby])

func npc_daily() -> void:
	var npcs: Array = G.S.sims.filter(func(s): return s.hh != G.S.activeHH and not s.get("dead") and s.age != "baby")
	var single = func(s): return G.partnerOf(s) == null and Sim.is_adultish(s)
	for i in 10:
		var a = G.choice(npcs); var b = G.choice(npcs)
		if not a or not b or a == b: continue
		var r = G.rel(a.id, b.id); r.met = true; r.f = clampf(r.f + G.rint(-6, 12), -100, 100)
		var fam: bool = a.parents.has(b.id) or b.parents.has(a.id) or a.hh == b.hh
		if not fam and single.call(a) and single.call(b) and r.f > 30 and randf() < .35:
			r.r = clampf(r.r + G.rint(5, 20), 0, 100)
			if r.r > 60:
				r.partner = true
				if G.S.sims.any(func(m): return m.hh == G.S.activeHH and (G.has_rel(m.id, a.id) or G.has_rel(m.id, b.id))): G.notify("💕 Gossip: %s and %s are dating!" % [G.full_name(a), G.full_name(b)], "💕")
	for k in G.S.rels:
		var r: Dictionary = G.S.rels[k]
		if r.get("partner") and not r.get("married") and randf() < .08:
			var ab: PackedStringArray = k.split("_"); var a = G.sim_by_id(int(ab[0])); var b = G.sim_by_id(int(ab[1]))
			if a and b and a.hh != G.S.activeHH and b.hh != G.S.activeHH and Sim.is_adultish(a) and Sim.is_adultish(b) and not a.get("dead") and not b.get("dead"):
				r.married = true; r.engaged = false
				if b.hh != a.hh:
					var hb = G.hh_by_id(b.hh)
					if hb and hb.members.size() == 1 and hb.get("lotId") == null: Acts.move_into(b, a.hh)
				G.notify("💒 Town news: %s married %s!" % [G.full_name(a), G.full_name(b)], "💒")
	for s in npcs:
		if s.get("job") and randf() < .12 and s.job.lvl < 9: s.job.lvl += 1
		if Sim.is_adultish(s) and not s.get("job") and randf() < .1: s.job = {"id": G.choice(adult_careers()), "lvl": 0, "perf": 0}
	for k in G.S.rels.keys():
		var r: Dictionary = G.S.rels[k]
		if not r.get("married") or randf() > .03: continue
		var ab: PackedStringArray = k.split("_"); var a = G.sim_by_id(int(ab[0])); var b = G.sim_by_id(int(ab[1]))
		if not a or not b or a.hh == G.S.activeHH or a.get("dead") or b.get("dead"): continue
		var mom = a if a.gender == "f" else (b if b.gender == "f" else null)
		if not mom or mom.age == "elder" or a.gender == b.gender: continue
		var kid = Sim.make_sim({"age": "child", "last": mom.last, "hh": mom.hh, "parents": [a.id, b.id], "offlot": true}); kid.ageDays = 0; kid.school = {"perf": 20, "hw": 0}
		var h = G.hh_by_id(mom.hh)
		if h: h.members.append(kid.id)
		for pp in [a, b]: G.rel(pp.id, kid.id).merge({"met": true, "f": 60}, true)

func start_gathering(club: Dictionary) -> void:
	var lot = null
	for l in G.S.lots: if l.type == club.venue: lot = l; break
	if lot == null: for l in G.S.lots: if l.type == "park": lot = l; break
	var tags = []
	for a in club.acts:
		for x in D.CLUB_ACTS: if x.id == a: tags.append(x.tag)
	G.S.gathering = {"club": club.id, "lotId": lot.id, "end": G.S.t + 240, "members": club.members.duplicate(), "tags": tags + club.acts, "perks": club.perks.duplicate()}
	var h = G.hh_by_id(G.S.activeHH)
	var trav: Array = club.members.filter(func(id): var s = G.sim_by_id(id); return s and s.hh == h.id and not s.get("atWork") and not s.get("dead") and s.age != "baby")
	if trav.is_empty(): G.notify("No household members in this club are available.", "🎪"); G.S.gathering = null; return
	go_to(lot, trav); G.notify("%s %s gathering started at %s! Do club activities to earn points." % [club.icon, club.name, lot.name], club.icon)
