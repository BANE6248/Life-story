extends Node
## Global game state + helpers (port of legacy core.js). State lives in S (plain Dictionaries/Arrays, JSON-saveable).

signal notified(n: Dictionary)
signal event(name: String, args: Array)

var S = {}            # the whole save state
var sim_map = {}      # id -> sim dict (rebuilt on load)
const DAY := 1440
const SAVE_DIR := "user://saves/"

## JS-style truthiness (bool() in GDScript rejects dictionaries, arrays, objects and strings)
func truthy(v) -> bool:
	match typeof(v):
		TYPE_NIL: return false
		TYPE_BOOL: return v
		TYPE_INT, TYPE_FLOAT: return v != 0
		TYPE_STRING, TYPE_STRING_NAME: return v != ""
		TYPE_OBJECT: return is_instance_valid(v)
		_: return true
func rand(a: float, b: float) -> float: return a + randf() * (b - a)
func rint(a: int, b: int) -> int: return randi_range(a, b)
func choice(arr: Array): return arr[randi() % arr.size()] if arr.size() else null
func fmt(n: float) -> String:
	var s = str(int(round(n))); var out = ""; var c = 0
	for i in range(s.length() - 1, -1, -1):
		out = s[i] + out; c += 1
		if c % 3 == 0 and i > 0 and s[i - 1] != "-": out = "," + out
	return "§" + out
func uid() -> int: S.nextId += 1; return int(S.nextId) - 1

func sim_by_id(id) -> Variant:
	if id == null: return null
	return sim_map.get(int(id))
func pet_by_id(id) -> Variant:
	for p in S.pets: if int(p.id) == int(id): return p
	return null
func hh_by_id(id) -> Variant:
	if id == null: return null
	for h in S.hhs: if int(h.id) == int(id): return h
	return null
func lot_by_id(id) -> Variant:
	if id == null: return null
	for l in S.lots: if int(l.id) == int(id): return l
	return null
func full_name(s: Dictionary) -> String: return "%s %s" % [s.first, s.last]

func day_of(t: float) -> int: return int(floor(t / DAY))
func dow(t: float) -> int: return day_of(t) % 7
func hour_of(t: float) -> float: return fmod(t, DAY) / 60.0
func clock_str(t: float) -> String:
	var h = int(hour_of(t)); var m = int(fmod(t, 60))
	return "%d:%02d %s" % [((h + 11) % 12) + 1, m, "PM" if h >= 12 else "AM"]

# ---------- relationships ----------
func rel_key(a, b) -> String:
	a = int(a); b = int(b)
	return "%d_%d" % [a, b] if a < b else "%d_%d" % [b, a]
func rel(a, b) -> Dictionary:
	var k = rel_key(a, b)
	if not S.rels.has(k): S.rels[k] = {"f": 0.0, "r": 0.0, "met": false}
	return S.rels[k]
func has_rel(a, b) -> bool: return S.rels.has(rel_key(a, b))
func rel_label(r: Dictionary, a, b) -> String:
	var sa = sim_by_id(a); var sb = sim_by_id(b)
	if sa and sb:
		if sb.get("parents", []).has(a): return "Child"
		if sa.get("parents", []).has(b): return "Parent"
		for p in sa.get("parents", []):
			if sb.get("parents", []).has(p): return "Sibling"
	if r.get("married"): return "Spouse"
	if r.get("engaged"): return "Fiancé(e)"
	if r.get("partner"): return "Partner"
	if r.get("bff"): return "Best Friend"
	if r.f >= 60: return "Good Friend"
	if r.f >= 30: return "Friend"
	if r.f <= -60: return "Enemy"
	if r.f <= -25: return "Disliked"
	if r.r >= 30: return "Crush"
	return "Acquaintance" if r.get("met") else "Stranger"

# ---------- helpers used by aspirations / socials ----------
func skill_lvl(s: Dictionary, id: String) -> int:
	var xp: float = s.get("skills", {}).get(id, 0.0); var l = 0
	while l < 10 and xp >= D.SKILL_XP[l + 1]: l += 1
	return l
func sk(s, id: String) -> int: return skill_lvl(s, id)
func st(s, k: String) -> float: return float(s.get("stats", {}).get(k, 0))
func bump(s: Dictionary, k: String, n := 1.0) -> void:
	if not s.has("stats"): s.stats = {}
	s.stats[k] = float(s.stats.get(k, 0)) + n
func hh(s) -> Dictionary:
	var h = hh_by_id(s.get("hh"))
	return h if h else {"funds": 0, "members": []}
func hhMembers(s) -> Array: return S.sims.filter(func(x): return x.get("hh") == s.get("hh") and not x.get("dead", false))
func partnerOf(s) -> Variant:
	for k in S.rels:
		var r: Dictionary = S.rels[k]
		if r.get("partner") or r.get("engaged") or r.get("married"):
			var ab: PackedStringArray = k.split("_"); var a = int(ab[0]); var b = int(ab[1])
			if a == int(s.id) or b == int(s.id):
				var o = sim_by_id(b if a == int(s.id) else a)
				if o and not o.get("dead", false): return o
	return null
func friendCount(s) -> int:
	var n = 0
	for k in S.rels:
		var ab: PackedStringArray = k.split("_")
		if (int(ab[0]) == int(s.id) or int(ab[1]) == int(s.id)) and S.rels[k].f >= 30: n += 1
	return n
func childCount(s) -> int: return S.sims.filter(func(c): return c.get("parents", []).has(s.id)).size()
func lotValue(s) -> float:
	var lot = lot_by_id(hh(s).get("lotId"))
	return Lots.worth(lot) if lot else 0.0
func ownsCarWorth(s, v: float) -> bool:
	var lot = lot_by_id(hh(s).get("lotId"))
	if not lot: return false
	for o in lot.objects:
		var d = D.OBJ.get(o.type)
		if d and d.get("car") and d.get("price", 0) >= v: return true
	return false
func curLot() -> Variant: return lot_by_id(S.get("lotId"))

# ---------- notifications / events ----------
func notify(text: String, icon := "💬", sim_id = null) -> void:
	var n = {"text": text, "icon": icon, "t": S.get("t", 0), "simId": sim_id}
	if S.has("log"):
		S.log.push_front(n)
		if S.log.size() > 80: S.log.pop_back()
	notified.emit(n)
func emit_ev(name: String, args := []) -> void: event.emit(name, args)

# ---------- save / load ----------
func _strip(v):
	if v is Dictionary:
		var o = {}
		for k in v:
			if str(k).begins_with("_") or k in ["path", "cur", "occ", "surf", "objMap", "anim"]: continue
			o[k] = _strip(v[k])
		return o
	if v is Array: return v.map(func(x): return _strip(x))
	if v is PackedByteArray: return {"__bytes": Marshalls.raw_to_base64(v)}
	return v

func serialize() -> String:
	var st2: Dictionary = _strip(S)
	for s in st2.sims:
		var q: Array = s.get("queue", [])
		s.queue = q.filter(func(x): return x is Dictionary and x.has("save")).map(func(x): return x.save)
	return JSON.stringify(st2)

func _restore(v):
	if v is Dictionary:
		if v.has("__bytes"): return Marshalls.base64_to_raw(v.__bytes)
		for k in v: v[k] = _restore(v[k])
		return v
	if v is Array:
		for i in v.size(): v[i] = _restore(v[i])
		return v
	if v is float and v == floor(v) and abs(v) < 1e12: return int(v)  # JSON numbers -> ints when whole (ids, coords)
	return v

func save_game(slot := 0, silent := false) -> bool:
	DirAccess.make_dir_recursive_absolute(SAVE_DIR)
	var f = FileAccess.open(SAVE_DIR + "slot%d.json" % slot, FileAccess.WRITE)
	if f == null: notify("Save failed.", "⚠️"); return false
	f.store_string(serialize())
	var hhd = hh_by_id(S.get("activeHH"))
	var m = FileAccess.open(SAVE_DIR + "meta%d.json" % slot, FileAccess.WRITE)
	m.store_string(JSON.stringify({"name": hhd.name if hhd else "", "t": S.t, "date": Time.get_unix_time_from_system()}))
	if not silent: notify("Game saved.", "💾")
	return true

func load_game(slot := 0) -> bool:
	var p = SAVE_DIR + "slot%d.json" % slot
	if not FileAccess.file_exists(p): return false
	var d = JSON.parse_string(FileAccess.get_file_as_string(p))
	if d == null: return false
	S = _restore(d)
	for s in S.sims: s.queue = []; s.cur = null; s.path = null
	for pt in S.pets: pt.cur = null; pt.path = null
	rebuild_sim_map()
	for l in S.lots: Lots.rebuild_occ(l)
	return true

func save_meta(slot: int) -> Variant:
	var p = SAVE_DIR + "meta%d.json" % slot
	return JSON.parse_string(FileAccess.get_file_as_string(p)) if FileAccess.file_exists(p) else null

func rebuild_sim_map() -> void:
	sim_map.clear()
	for s in S.sims: sim_map[int(s.id)] = s
