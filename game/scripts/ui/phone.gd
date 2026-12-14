class_name Phone
extends RefCounted
## Phone (contacts, career, household, shop, clubs, rewards, services), neighborhood map & travel, menu (save/load/settings),
## careers list, boutique, dates.

const MAPPOS := {"home": [[12, 18], [30, 14], [12, 58], [30, 60], [12, 86], [32, 86]], "gym": [72, 16], "club": [88, 30], "park": [50, 52], "cafe": [72, 56], "shop": [88, 62], "library": [70, 86], "lounge": [88, 88]}
const VENUE_D := {"gym": "Work out, juice bar, showers.", "club": "Dance floors, DJ, bars — nightlife!", "park": "Grill, swings, chess, fire pit, fishing pond.", "cafe": "Coffee, food, open mic, piano.", "shop": "Designer clothes boutique!", "library": "Books, computers, chess, quiet study.", "lounge": "Drinks, pool, darts, piano, fireplace."}
static var _adopt: Array = []

static func _row(left: Array, right: Array = []) -> HBoxContainer:
	var h := UIK.hbox([], 8)
	var v := UIK.vbox(left, 1); v.size_flags_horizontal = Control.SIZE_EXPAND_FILL; h.add_child(v)
	for r in right: if r: h.add_child(r)
	return h

static func _wrap(text: String, small := true, w := 520) -> Label:
	var l := UIK.lbl(text, "Small" if small else ""); l.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART; l.custom_minimum_size.x = w; return l

static func _tabs(hud: Hud, cur: String, tabs: Array, cb: Callable) -> HFlowContainer:
	var f := HFlowContainer.new()
	for t in tabs: f.add_child(UIK.btn(t[1], func(): hud.close_modal(); cb.call(t[0]), "Sel" if cur == t[0] else ""))
	return f

# ---------------------------------------------------------------- phone
static func open(hud: Hud, tab := "contacts") -> void:
	var s = G.sim_by_id(G.S.selId)
	if s == null: return
	var hh = G.hh_by_id(G.S.activeHH)
	var body := UIK.vbox([], 8)
	body.add_child(_tabs(hud, tab, [["contacts", "👥 Contacts"], ["career", "💼 Career"], ["house", "🏠 Household"], ["shop", "🛍️ Shop"], ["clubs", "🎪 Clubs"], ["rewards", "🏆 Rewards"], ["services", "🍕 Services"]], func(t): open(hud, t)))
	match tab:
		"contacts":
			var known: Array = G.S.sims.filter(func(t): return t != s and not t.get("dead") and t.age != "baby" and G.has_rel(s.id, t.id) and G.rel(s.id, t.id).get("met"))
			known.sort_custom(func(a, b): return G.rel(s.id, a.id).get("f", 0) > G.rel(s.id, b.id).get("f", 0))
			if known.is_empty(): body.add_child(_wrap("No contacts yet — meet people around town!"))
			for t in known.slice(0, 30):
				var r := G.rel(s.id, t.id); var here: bool = t.get("lotId") == G.S.lotId and not t.get("offlot")
				var tr := TextureRect.new(); tr.custom_minimum_size = Vector2(40, 40); tr.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
				hud.portraits.portrait(t, tr)
				var btns := [UIK.btn("📞", func():
					if t.get("atWork"): G.notify("%s is busy." % t.first, "📵"); return
					r.f = clampf(r.get("f", 0) + 4, -100, 100); s.needs.social = clampf(s.needs.social + 25, 0, 100); s.needs.fun = clampf(s.needs.fun + 5, 0, 100)
					Sim.queue_act(s, "self_phone", {"label": "Call " + t.first, "icon": "📞"}); G.notify("%s had a nice phone chat with %s." % [s.first, t.first], "📞"); hud.close_modal())]
				if not here: btns.append(UIK.btn("🏠", func(): invite_over(hud, s, t)))
				if not here and Sim.is_adultish(t) and Sim.is_adultish(s) and r.get("r", 0) >= 15: btns.append(UIK.btn("💕", func(): hud.close_modal(); date_with(hud, s, t)))
				if not here: btns.append(UIK.btn("🎉", func(): pick_venue(hud, func(l):
					if t.get("atWork"): G.notify("%s is busy." % t.first, "📵"); return
					Life.go_to(l, [s.id], {"date": t.id}); G.notify("%s is hanging out with %s." % [s.first, t.first], "🎉"))))
				var info := "%s · ❤ %d%s%s" % [G.rel_label(r, s.id, t.id), int(r.get("f", 0)), (" · 💕 %d" % int(r.r)) if r.get("r", 0) else "", " · at work" if t.get("atWork") else ""]
				var row := _row([UIK.lbl("%s %s" % [t.first, t.last], "Bold"), UIK.lbl(info, "Small")], btns); row.add_child(tr); row.move_child(tr, 0)
				body.add_child(row)
		"career":
			if s.get("job"):
				var c: Dictionary = D.CAREERS[s.job.id]
				body.add_child(UIK.lbl("%s %s (%s) — %s/hr" % [c.i, c.titles[s.job.lvl], c.n, G.fmt(c.pay[s.job.lvl])], "Bold"))
				body.add_child(UIK.hbox([UIK.btn("Quit Job", func(): hud.confirm("Quit?", "Quit your job as %s?" % c.titles[s.job.lvl], func(): s.job = null; G.notify("%s quit." % s.first, "👋")))]))
			else: body.add_child(UIK.btn("💼 Find a Job", func(): hud.close_modal(); open_jobs(hud, s), "Pri"))
			if s.get("school"): body.add_child(UIK.lbl("🎒 School grade: %s" % Life.grade_of(s)))
		"house":
			var due := 0.0
			for b in hh.get("bills", []): due += float(b.amount)
			body.add_child(UIK.lbl("💰 Funds: %s · 🧾 Bills due: %s%s" % [G.fmt(hh.funds), G.fmt(due), " · ⚡ POWER OFF" if hh.get("powerOff") else ""], "Bold"))
			body.add_child(UIK.hbox([UIK.btn("Pay Bills", func(): Life.pay_bills(s); hud.close_modal(); open(hud, "house")), UIK.btn("🏷️ Move Household", func(): hud.close_modal(); choose_lot(hud, true)),
				UIK.btn("👗 Edit in CAS", func(): hud.close_modal(); hud._mode_btn("cas"))]))
			var inv: Array = hh.get("inv", [])
			body.add_child(UIK.lbl("Inventory (%d)" % inv.size(), "Bold"))
			for i in inv.size():
				var it: Dictionary = inv[i]
				var ic: String = it.get("icon", {"painting": "🖼️", "book": "📚", "produce": "🥕", "gadget": "⚙️", "fish": "🐟"}.get(it.get("kind", ""), "📦"))
				body.add_child(_row([UIK.lbl("%s %s" % [ic, it.name])], [UIK.lbl(G.fmt(it.get("value", 0)), "Small"), UIK.btn("Sell", func(): hh.funds += int(it.get("value", 0)); inv.erase(it); Sfx.play("buy"); hud.close_modal(); open(hud, "house"))]))
		"shop":
			body.add_child(UIK.lbl("Adopt a Pet", "Bold"))
			if _adopt.is_empty(): _adopt = [pet_draft("dog"), pet_draft("cat"), pet_draft("dog" if randf() < .5 else "cat")]
			var f := HFlowContainer.new()
			for p in _adopt:
				var cost := 350 if p.kind == "dog" else 250
				f.add_child(UIK.btn("%s %s (%s, %s) §%d" % ["🐶" if p.kind == "dog" else "🐱", p.name, p.breed, p.trait, cost], func(): adopt(hud, hh, p, cost)))
			body.add_child(f)
			body.add_child(UIK.lbl("Cars", "Bold")); body.add_child(_wrap("Cars are in Buy Mode → Vehicles. Place one on your lot to travel faster and go on joyrides."))
			body.add_child(UIK.btn("🚗 Open Vehicles", func(): hud.close_modal(); hud.buybuild.buy_cat = "vehicles"; Game.I.set_mode("buy")))
			body.add_child(UIK.lbl("Designer Clothes", "Bold")); body.add_child(UIK.btn("👗 Boutique", func(): hud.close_modal(); open_shop(hud)))
		"clubs":
			for c in G.S.clubs:
				var mem: bool = c.members.has(s.id)
				var acts := "".join(c.acts.map(func(a): return _club_icon(a)))
				var btns := []
				if mem:
					btns.append(UIK.btn("🎪 Gather", func(): hud.close_modal(); Life.start_gathering(c)))
					btns.append(UIK.btn("Perks", func(): club_perks(hud, c)))
					btns.append(UIK.btn("Leave", func(): c.members.erase(s.id); hud.close_modal(); open(hud, "clubs")))
				else:
					btns.append(UIK.btn("Join", func():
						var lead = G.sim_by_id(c.leader); var f2: float = G.rel(s.id, lead.id).get("f", 50) if lead else 50.0
						if f2 >= 10 or randf() < .4: c.members.append(s.id); G.bump(s, "clubJoin"); G.notify("%s joined %s!" % [s.first, c.name], c.icon)
						else: G.notify("%s said no — get to know %s better first." % [c.name, lead.first if lead else "the leader"], "🙅")
						hud.close_modal(); open(hud, "clubs"), "Pri"))
				body.add_child(_row([UIK.lbl("%s %s" % [c.icon, c.name], "Bold"), UIK.lbl("%d members · meets at %s · %s · ⭐ %d" % [c.members.size(), D.LOT_TYPES[c.venue].n, acts, int(c.points)], "Small")], btns))
			body.add_child(UIK.btn("➕ Create a Club", func(): hud.close_modal(); create_club(hud, s), "Pri"))
		"rewards":
			body.add_child(UIK.lbl("%s has ✨ %d satisfaction points." % [s.first, int(s.sat)], "Bold"))
			for r in D.REWARDS:
				var owned: bool = s.get("rewards", []).has(r.id)
				body.add_child(_row([UIK.lbl("%s %s" % [r.i, r.n], "Bold"), _wrap(r.d, true, 420)], [UIK.lbl("✔") if owned else UIK.btn("✨ %d" % r.cost, func():
					if s.sat < r.cost: G.notify("Not enough satisfaction points.", "✨"); return
					s.sat -= r.cost; apply_reward(s, r); hud.close_modal(); open(hud, "rewards"))]))
		"services":
			var f := HFlowContainer.new()
			f.add_child(UIK.btn("🍕 Order Pizza (§40)", func():
				if not Acts.charge(s, 40): return
				hud.close_modal(); G.notify("Pizza is on the way! 🍕", "🛵")
				await hud.get_tree().create_timer(3.0).timeout
				var lot = G.curLot(); var sp = Sim.free_surface_near(lot, lot.w / 2.0, lot.h / 2.0)
				if sp == null: sp = Lots.random_free_tile(lot, Lots.entry_point(lot), 2)
				Sim.spawn_dyn(lot, "pizza", sp[0], sp[1], {"meal": "pizza", "name": "Pizza", "icon": "🍕", "servings": 6, "q": 5, "cal": 700}); G.notify("Pizza has arrived! 🍕", "🍕")))
			f.add_child(UIK.btn("🧹 Maid (§60)", func():
				if not Acts.charge(s, 60): return
				var lot = G.curLot()
				for o in lot.objects.filter(func(o): return o.type in ["dirty", "puddle"]): Sim.despawn_obj(lot, o)
				for o in lot.objects: if o.type == "trash" or Lots.obj_def(o).get("litter"): o.state.full = false; o.state.dirty = 0
				G.notify("The maid cleaned up the house. ✨", "🧹"); hud.close_modal()))
			f.add_child(UIK.btn("🔧 Repairman (§120)", func():
				if not Acts.charge(s, 120): return
				for o in G.curLot().objects: if o.get("state", {}).get("broken"): o.state.broken = false; G.emit_ev("obj_changed", [o])
				G.notify("Everything is fixed!", "🔧"); hud.close_modal()))
			f.add_child(UIK.btn("🎂 Birthday Cake (§60)", func():
				var lot = G.curLot()
				if lot.get("ownerHH") != G.S.activeHH: G.notify("Need to be home.", "🏠"); return
				if not Acts.charge(s, 60): return
				var sp = Sim.free_surface_near(lot, s.x, s.y)
				if sp == null: sp = Lots.random_free_tile(lot, [s.x, s.y], 2)
				var o = Lots.add_obj(lot, "cake_stand", int(sp[0]), int(sp[1]), 0, 0); G.emit_ev("obj_added", [lot, o])
				G.notify("A birthday cake is ready! Tap it to celebrate a birthday.", "🎂"); hud.close_modal()))
			f.add_child(UIK.btn("👶 Adopt a Child (§1000)", func():
				if not Sim.is_adultish(s): return
				if G.hhMembers(s).size() >= 8: G.notify("Household full.", "🏠"); return
				if not Acts.charge(s, 1000): return
				var par := [s.id]; var pt = G.partnerOf(s)
				if pt and pt.hh == s.hh: par.append(pt.id)
				var k := Sim.make_sim({"age": "child", "last": s.last, "hh": s.hh, "parents": par, "lotId": G.S.lotId, "homeLot": hh.lotId})
				k.school = {"perf": 20, "hw": 0}; hh.members.append(k.id)
				var t = Lots.random_free_tile(G.curLot(), Lots.entry_point(G.curLot()), 2); k.x = t[0] + .5; k.y = t[1] + .5
				for p in par: G.rel(p, k.id).merge({"met": true, "f": 50}, true)
				Sim.refresh_whims(k); G.notify("%s %s joined the family! 👧" % [k.first, k.last], "👶"); hud.close_modal(); hud.refresh_all()))
			body.add_child(f)
	hud.modal("📱 %s's Phone" % s.first, body, {"w": 790})  # wide enough that the scrollbar does not wrap the tab row

static func _club_icon(a) -> String:
	for x in D.CLUB_ACTS: if x.id == a: return x.i
	return ""

static func invite_over(hud: Hud, s, t) -> void:
	var lot = G.curLot()
	if lot.get("ownerHH") != G.S.activeHH: G.notify("You need to be at home.", "🏠"); return
	if t.get("atWork") or G.rel(s.id, t.id).get("f", 0) < -10: G.notify("%s declined." % t.first, "🙅"); return
	hud.close_modal(); G.notify("%s will be over soon!" % t.first, "🚗")
	await hud.get_tree().create_timer(2.5).timeout
	t.lotId = G.S.lotId; t.offlot = false; var e = Lots.entry_point(G.curLot()); t.x = e[0] + .5; t.y = e[1] + .5; t.visitUntil = G.S.t + 300; Sim.cancel_all(t)
	G.notify("%s has arrived!" % t.first, "👋")

static func date_with(hud: Hud, s, t) -> void:
	var r := G.rel(s.id, t.id)
	pick_venue(hud, func(l):
		if t.get("atWork"): G.notify("%s is busy." % t.first, "📵"); return
		if randf() < .25 + r.get("r", 0) / 100.0 + r.get("f", 0) / 300.0:
			G.bump(s, "date"); Life.go_to(l, [s.id], {"date": t.id}); Sim.add_moodlet(s, "flirty", 2, 300, "On a Date")
			G.notify("%s is on a date with %s! 💕" % [s.first, t.first], "💕")
			if G.S.settings.get("minigames", true): hud.start_minigame(["date", s.id, {"target": t.id}])
		else: G.notify("%s turned down the date." % t.first, "💔"))

static func pet_draft(kind: String) -> Dictionary:
	var br = G.choice(D.PET_BREEDS[kind])
	return {"kind": kind, "name": G.choice(D.PET_NAMES), "breed": br[0], "c1": br[1], "c2": br[2], "trait": G.choice(D.PET_TRAITS), "size": G.rand(.8, 1.15) if kind == "dog" else G.rand(.62, .75),
		"ears": "up" if kind == "dog" and randf() < .3 else "down", "needs": {"hunger": 80, "bladder": 80, "energy": 80, "fun": 70, "social": 70}, "x": 2, "y": 2, "face": 0, "anim": "idle"}

static func adopt(hud: Hud, hh, p: Dictionary, cost: int) -> void:
	if hh.funds < cost: G.notify("Not enough money.", "💸"); return
	if hh.get("lotId") == null: return
	hh.funds -= cost
	var o := p.duplicate(true); o.hh = hh.id; o.lotId = hh.lotId; o.offlot = G.S.lotId != hh.lotId
	var np = Acts.make_pet(p.kind, o)
	if not np.offlot: var t = Lots.random_free_tile(G.curLot(), Lots.entry_point(G.curLot()), 2); np.x = t[0] + .5; np.y = t[1] + .5
	for m in hh.members: G.rel(m, np.id).merge({"met": true, "f": 40}, true)
	_adopt.erase(p); G.notify("Welcome home, %s! %s" % [p.name, "🐶" if p.kind == "dog" else "🐱"], "🐾"); Sfx.play("buy")
	hud.close_modal(); hud.refresh_all()

static func apply_reward(s, r) -> void:
	if r.get("trait"): s.rewards.append(r.id)
	match r.id:
		"potion_mood": Sim.add_moodlet(s, "happy", 4, 480, "Mood Booster")
		"potion_youth": s.ageDays = 0
		"potion_need": for k in s.needs: s.needs[k] = 100
		"potion_fit": s.fat = clampf(s.fat - 20, 0, 100)
	G.notify("%s got: %s!" % [s.first, r.n], r.i, s.id); Sfx.play("level")

static func open_rewards(hud: Hud, _s) -> void: open(hud, "rewards")

static func club_perks(hud: Hud, c) -> void:
	var b := UIK.vbox([], 6)
	for p in D.CLUB_PERKS:
		b.add_child(_row([UIK.lbl("%s %s" % [p.i, p.n], "Bold"), _wrap(p.d, true, 380)], [UIK.lbl("✔") if c.perks.has(p.id) else UIK.btn("⭐ %d" % p.cost, func():
			if c.points < p.cost: G.notify("Not enough club points.", "⭐"); return
			c.points -= p.cost; c.perks.append(p.id); hud.close_modal(); club_perks(hud, c))]))
	hud.modal("%s %s Perks (⭐ %d)" % [c.icon, c.name, int(c.points)], b)

static func create_club(hud: Hud, s, draft := {}) -> void:
	if draft.is_empty(): draft = {"name": "%s's Club" % s.first, "icon": "🌸", "venue": "park", "acts": ["social"]}
	var b := UIK.vbox([], 8)
	var le := LineEdit.new(); le.text = draft.name; le.text_changed.connect(func(t): draft.name = t); b.add_child(UIK.lbl("Name", "Bold")); b.add_child(le)
	var redraw := func(): hud.close_modal(); create_club(hud, s, draft)
	b.add_child(UIK.lbl("Icon", "Bold")); var f := HFlowContainer.new()
	for i in ["🌸", "💃", "🏋️", "📚", "🎨", "🍷", "🎮", "🌙", "⭐", "🦋", "👑", "🎸"]: f.add_child(UIK.btn(i, func(): draft.icon = i; redraw.call(), "Sel" if draft.icon == i else ""))
	b.add_child(f)
	b.add_child(UIK.lbl("Meeting Place", "Bold")); f = HFlowContainer.new()
	for k in D.LOT_TYPES: if k != "home": f.add_child(UIK.btn("%s %s" % [D.LOT_TYPES[k].i, D.LOT_TYPES[k].n], func(): draft.venue = k; redraw.call(), "Sel" if draft.venue == k else ""))
	b.add_child(f)
	b.add_child(UIK.lbl("Activities (up to 3)", "Bold")); f = HFlowContainer.new()
	for a in D.CLUB_ACTS:
		f.add_child(UIK.btn("%s %s" % [a.i, a.n], func():
			if draft.acts.has(a.id): draft.acts.erase(a.id)
			elif draft.acts.size() < 3: draft.acts.append(a.id)
			redraw.call(), "Sel" if draft.acts.has(a.id) else ""))
	b.add_child(f)
	b.add_child(UIK.btn("Create Club", func():
		var c := {"id": G.uid(), "name": draft.name, "icon": draft.icon, "color": "#ff6fa8", "venue": draft.venue, "acts": draft.acts, "members": [s.id], "leader": s.id, "points": 0, "perks": []}
		G.S.clubs.append(c); G.bump(s, "clubJoin"); G.notify("%s %s was founded! Invite friends with the \"Invite to Club\" social." % [c.icon, c.name], c.icon); hud.close_modal(); open(hud, "clubs"), "Pri"))
	hud.modal("🎪 New Club", b)

static func open_jobs(hud: Hud, s) -> void:
	if s == null: return
	var lst: Array = D.CAREERS.keys().filter(func(k): return D.CAREERS[k].get("teen") if s.age == "teen" else (not D.CAREERS[k].get("teen") and Sim.is_adultish(s)))
	if lst.is_empty(): G.notify("%s is too young for a job." % s.first, "🧸"); return
	var b := UIK.vbox([], 8)
	for k in lst:
		var c: Dictionary = D.CAREERS[k]
		var sk := ", ".join(c.get("skills", []).map(func(x): return D.SKILLS[x].n if D.SKILLS.has(x) else x))
		var cur: bool = s.get("job") != null and s.job.id == k
		b.add_child(_row([UIK.lbl("%s %s" % [c.i, c.n], "Bold"), _wrap("Start: %s · %s/hr · %s %d:00–%d:00 · Skills: %s" % [c.titles[0], G.fmt(c.pay[0]), " ".join(c.days.map(func(d): return D.DAYN[int(d)])), c.start, int(c.start + c.len) % 24, sk], true, 460)],
			[UIK.btn("Current" if cur else "Join", func():
				s.job = {"id": k, "lvl": 0, "perf": 0, "tone": "normal"}; G.notify("%s joined the %s career as %s!" % [s.first, c.n, c.titles[0]], c.i, s.id); hud.close_modal(); hud.render_panel(), "Sel" if cur else "Pri")]))
	hud.modal("💼 Careers", b, {"w": 680})

static func open_shop(hud: Hud) -> void:
	Game.I.set_mode("cas"); hud.open_cas({"mode": "wardrobe", "simId": G.S.selId})

# ---------------------------------------------------------------- map / travel
static func open_map(hud: Hud) -> void:
	var hh = G.hh_by_id(G.S.activeHH)
	var map := Panel.new(); map.custom_minimum_size = Vector2(820, 420)
	var ms := UIK.sbox(Color("#cfe8c4"), 16); map.add_theme_stylebox_override("panel", ms); map.clip_contents = true
	for r in [[0, .37, 1, .03], [.57, 0, .02, 1], [0, .7, 1, .03]]:
		var rd := ColorRect.new(); rd.color = Color("#a7a39c"); rd.position = Vector2(r[0] * 820, r[1] * 420); rd.size = Vector2(r[2] * 820, r[3] * 420); map.add_child(rd)
	var pond := Panel.new(); pond.add_theme_stylebox_override("panel", UIK.sbox(Color("#8ecae6"), 60)); pond.position = Vector2(.42 * 820, .48 * 420); pond.size = Vector2(90, 50); map.add_child(pond)
	var hi := 0; var placed: Array[Rect2] = []
	for l in G.S.lots:
		var pos: Array = MAPPOS.home[hi % 6] if l.type == "home" else MAPPOS.get(l.type, [50, 50])
		if l.type == "home": hi += 1
		var own = G.hh_by_id(l.ownerHH) if l.get("ownerHH") != null else null
		var ic: String = ("🏡" if l.ownerHH == G.S.activeHH else ("🏠" if own else "🪧")) if l.type == "home" else D.LOT_TYPES[l.type].i
		var nm: String = ((own.name + (" (You)" if l.ownerHH == G.S.activeHH else "")) if own else "For Sale") if l.type == "home" else l.name
		var b := UIK.btn("%s %s" % [ic, nm], func(): lot_info(hud, l), "Sel" if l.id == G.S.lotId else ("Pri" if l.get("ownerHH") == G.S.activeHH else ""))
		b.add_theme_font_size_override("font_size", 16); map.add_child(b); b.reset_size(); b.position = Vector2(pos[0] / 100.0 * 820, pos[1] / 100.0 * 420) - b.size / 2
		b.position = b.position.clamp(Vector2(4, 4), Vector2(816, 416) - b.size)
		# nudge labels apart so neighbouring venues don't overlap
		for _i in 8:
			var r := Rect2(b.position, b.size).grow(3); var hit := false
			for o in placed: if r.intersects(o): hit = true; break
			if not hit: break
			b.position.y += b.size.y + 4
			if b.position.y + b.size.y > 416: b.position.y -= 2 * (b.size.y + 4) * (_i + 1)
			b.position = b.position.clamp(Vector2(4, 4), Vector2(816, 416) - b.size)
		placed.append(Rect2(b.position, b.size))
	var tt := Life.travel_time(hh)
	hud.modal("🗺️ Magnolia Springs", UIK.vbox([map, UIK.lbl("Travel takes %d minutes%s" % [tt, " by taxi (§15) — buy a car for faster trips!" if tt == 30 else " by car."], "Small")]), {"w": 840})

static func lot_info(hud: Hud, l) -> void:
	var hh = G.hh_by_id(G.S.activeHH); var own = G.hh_by_id(l.ownerHH) if l.get("ownerHH") != null else null
	var avail: Array = hh.members.map(func(id): return G.sim_by_id(id)).filter(func(s): return s and not s.get("dead") and not s.get("atWork") and s.age != "baby")
	var chosen := {}
	for s in avail: if s.get("lotId") == G.S.lotId and not s.get("offlot"): chosen[s.id] = true
	if chosen.is_empty() and avail.size(): chosen[avail[0].id] = true
	var desc: String = (("Home of the %s household." % own.name) if own else "For sale: %s" % G.fmt(Lots.worth(l))) if l.type == "home" else "%s · %s" % [D.LOT_TYPES[l.type].n, VENUE_D.get(l.type, "")]
	var who := HFlowContainer.new()
	var rw := func(self_ref):
		UIK.clear(who)
		for s in avail: who.add_child(UIK.btn(("✔ " if chosen.has(s.id) else "") + s.first, func():
			if chosen.has(s.id): chosen.erase(s.id)
			else: chosen[s.id] = true
			self_ref.call(self_ref), "Sel" if chosen.has(s.id) else ""))
	rw.call(rw)
	var acts := UIK.hbox([])
	if l.id != G.S.lotId:
		acts.add_child(UIK.btn("🏡 Go Home" if l.get("ownerHH") == G.S.activeHH else ("🚪 Visit" if l.type == "home" else "🚗 Travel Here"), func():
			var tr: Array = chosen.keys()
			if tr.is_empty(): G.notify("Choose at least one Sim.", "🚶"); return
			hud.close_all_modals(); Life.go_to(l, tr), "Pri"))
	if l.type == "home" and l.get("forSale"):
		acts.add_child(UIK.btn("🏷️ Move Here", func():
			hud.close_all_modals()
			var old_v := Lots.worth(G.lot_by_id(hh.lotId)) * .9 if hh.get("lotId") != null else 0.0
			hud.confirm("Move?", "Buy %s for %s? Your current home sells for %s." % [l.name, G.fmt(Lots.worth(l)), G.fmt(old_v)], func():
				if not Life.move_household_to(hh, l): G.notify("Not enough money!", "💸"); return
				start_live(l))))
	hud.modal("%s %s" % ["🏠" if l.type == "home" else D.LOT_TYPES[l.type].i, l.name], UIK.vbox([_wrap(desc, false, 460), UIK.lbl("Who goes?", "Bold"), who, acts]), {"w": 500})

static func start_live(l) -> void:
	var hh = G.hh_by_id(G.S.activeHH)
	var ids: Array = hh.members.filter(func(id): var s = G.sim_by_id(id); return s and not s.get("dead") and not s.get("atWork"))
	Life.enter_lot(l, ids)

static func choose_lot(hud: Hud, moving: bool) -> void:
	var hh = G.hh_by_id(G.S.activeHH)
	var lots: Array = G.S.lots.filter(func(l): return l.type == "home" and (l.get("forSale") or l.get("ownerHH") == hh.id))
	var b := UIK.vbox([_wrap("Household funds: %s. %s" % [G.fmt(hh.funds), "Selling your current home returns 90% of its value." if moving else "Pick a home to move into."], false)], 8)
	var g := GridContainer.new(); g.columns = 3; g.add_theme_constant_override("h_separation", 10); g.add_theme_constant_override("v_separation", 10)
	for l in lots:
		var cost := Lots.worth(l); var furnished: bool = l.objects.size() > 5
		var card := UIK.btn("%s  %s\n%s\n%s" % ["🏡" if furnished else "🌱", l.name, ("Furnished · %d objects" % l.objects.size()) if furnished else "Empty lot — build your dream home!", "Your home" if l.get("ownerHH") == hh.id else G.fmt(cost)], func():
			if l.get("ownerHH") == hh.id: return
			var budget: float = hh.funds + (Lots.worth(G.lot_by_id(hh.lotId)) * .9 if moving and hh.get("lotId") != null else 0.0)
			if budget < cost: G.notify("Not enough money for this lot.", "💸"); return
			Life.move_household_to(hh, l); hud.close_all_modals(); start_live(l))
		card.custom_minimum_size = Vector2(240, 96); card.alignment = HORIZONTAL_ALIGNMENT_LEFT; card.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
		g.add_child(card)
	b.add_child(g)
	hud.modal("Move Household" if moving else "Choose Your Home", b, {"w": 780, "sticky": not moving})

static func pick_venue(hud: Hud, cb: Callable) -> void:
	var g := GridContainer.new(); g.columns = 4; g.add_theme_constant_override("h_separation", 8); g.add_theme_constant_override("v_separation", 8)
	for l in G.S.lots.filter(func(l): return l.type != "home"):
		var b := UIK.btn("%s\n%s" % [D.LOT_TYPES[l.type].i, l.name], func(): hud.close_modal(); cb.call(l)); b.custom_minimum_size = Vector2(150, 80); b.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART; g.add_child(b)
	hud.modal("Where to?", g, {"w": 660})

# ---------------------------------------------------------------- menu
static func open_menu(hud: Hud) -> void:
	var st: Dictionary = G.S.settings
	var b := UIK.vbox([], 10)
	var top := HFlowContainer.new(); top.add_theme_constant_override("h_separation", 8); top.add_theme_constant_override("v_separation", 8)
	for x in [UIK.btn("💾 Save", func(): save_slots(hud, true), "Pri"), UIK.btn("📂 Load", func(): save_slots(hud, false)), UIK.btn("📜 Notifications", func(): log_view(hud)), UIK.btn("❓ How to Play", func(): help(hud))]: top.add_child(x)
	b.add_child(top)
	b.add_child(UIK.lbl("Settings", "Bold"))
	var f := HFlowContainer.new(); f.add_theme_constant_override("h_separation", 8); f.add_theme_constant_override("v_separation", 8)
	var rr := func(): hud.close_modal(); open_menu(hud)
	f.add_child(UIK.btn("🔊 Sound: %s" % ("ON" if st.sound else "OFF"), func(): st.sound = not st.sound; rr.call()))
	f.add_child(UIK.btn("🧠 Free Will: %s" % ("ON" if st.freeWill else "OFF"), func(): st.freeWill = not st.freeWill; rr.call()))
	f.add_child(UIK.btn("⏳ Aging: %s" % st.aging, func(): var o := ["short", "normal", "long", "off"]; st.aging = o[(o.find(st.aging) + 1) % 4]; rr.call()))
	f.add_child(UIK.btn("🎮 Mini-games: %s" % ("ON" if st.get("minigames", true) else "OFF"), func(): st.minigames = not st.get("minigames", true); rr.call()))
	f.add_child(UIK.btn("🎨 Graphics: %s" % ["Low", "Medium", "High"][int(st.get("quality", 1))], func(): st.quality = (int(st.get("quality", 1)) + 1) % 3; Game.I.world.set_quality(st.quality); rr.call()))
	f.add_child(UIK.btn("💾 Autosave: %s" % ("ON" if st.autosave else "OFF"), func(): st.autosave = not st.autosave; rr.call()))
	f.add_child(UIK.btn("🔠 Text size: %s" % UIK.UI_SIZES[int(UIK.pref("size", 0))], func(): UIK.cycle_ui_size(hud.get_tree()); rr.call()))
	b.add_child(f)
	b.add_child(UIK.lbl("Cheats", "Bold"))
	b.add_child(UIK.hbox([UIK.btn("💰 +§50,000", func(): G.hh_by_id(G.S.activeHH).funds += 50000; Sfx.play("buy")), UIK.btn("😊 Max Needs", func():
		for s in G.hhMembers({"hh": G.S.activeHH}): for k in s.needs: s.needs[k] = 100.0), UIK.btn("🏠 Quit to Title", func(): G.save_game(Game.I.slot, true); hud.get_tree().reload_current_scene())]))
	hud.modal("☰ Menu", b, {"w": 680})

static func save_slots(hud: Hud, saving: bool) -> void:
	var b := UIK.vbox([], 8)
	for i in 3:
		var m = G.save_meta(i)
		var desc := "Empty"
		if m: desc = "%s household · Day %d · %s" % [m.get("name", "?"), G.day_of(m.get("t", 0)), Time.get_datetime_string_from_unix_time(int(m.get("date", 0) / 1000.0) if m.get("date", 0) > 1e11 else int(m.get("date", 0))).replace("T", " ")]
		b.add_child(_row([UIK.lbl("Slot %d" % (i + 1), "Bold"), UIK.lbl(desc, "Small")], [UIK.btn("Save Here" if saving else "Load", func():
			if saving:
				Game.I.slot = i; G.save_game(i); hud.close_all_modals(); Sfx.play("good")
			elif m:
				hud.close_all_modals()
				if hud.title_screen: hud.title_screen._go()
				Game.I.load_slot(i), "Pri")]))
	hud.modal("Save Game" if saving else "Load Game", b, {"w": 560})

static func log_view(hud: Hud) -> void:
	var b := UIK.vbox([], 4)
	for n in G.S.get("log", []).slice(0, 50): b.add_child(_row([_wrap("%s %s" % [n.icon, n.text], false, 440)], [UIK.lbl(G.clock_str(n.t), "Small")]))
	hud.modal("Recent", b)

static func help(hud: Hud) -> void:
	hud.modal("❓ How to Play", _wrap("""• Tap objects, Sims and pets to open the interaction wheel. Tap your own Sim for solo actions and outfit changes.
• Drag with one finger to pan; pinch to zoom; twist two fingers to rotate; slide two fingers up/down to tilt.
• Keep needs (bottom-left) green: eat, sleep, shower, have fun and socialize. Moods change how fast Sims learn and work.
• When a Sim starts an activity with a mini-game (cooking, fishing, gardening, workouts, music, painting, repairs, homework, games…), tap the pink PLAY button — your score boosts skill gains, meal quality, money and mood.
• 🛋️ Buy and 🔨 Build to decorate your home. 👗 opens Create-a-Sim. 🗺️ travels around town. 📱 the phone has jobs, clubs, pets, services and rewards.
• Speeds: ⏸ ▶ ⏩ ⏭ (⏭ skips fast while everyone sleeps or works).""", false, 600), {"w": 640})
