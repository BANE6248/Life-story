extends Node
## Random looks / outfits and wardrobe queries (new MakeHuman-based character system).

const CATS := ["everyday", "formal", "athletic", "party", "sleep", "swim"]
const SKINS := ["#f6dcc8", "#f0cfb4", "#e8b896", "#dca47c", "#c88a5e", "#a8704a", "#8a5634", "#6a3e26", "#4e2c1c", "#f3d6c0"]
const HAIR_COLS := ["#1a1410", "#2e1e14", "#4a2c18", "#6a4022", "#8a5a30", "#a8743c", "#c89a5a", "#e0c080", "#f0e0b0", "#9a3a22", "#c45a30", "#e8e4e0", "#8a8a8e"]
const HAIR_FUN := ["#d4507a", "#ff8ab8", "#e8a0c0", "#8a5ad0", "#b08aff", "#4a8ad8", "#8ad0ff", "#3aa89a", "#e05030"]   # dyed colours (CAS only)
const EYES := ["brown", "brownlight", "blue", "lightblue", "deepblue", "green", "bluegreen", "grey", "ice"]
const LIPS := ["#c0505e", "#a83848", "#d8707a", "#e09080", "#8a2838", "#c86a6a", "#b0506a", "#d0605a"]
const SHADOWS := ["#8a6070", "#6a5a8a", "#a07850", "#5a6a8a", "#b08070", "#4a3a3a", "#c890a0"]
const BLUSH := ["#f08a9a", "#e8907a", "#d87a8a", "#f0a090"]
const FACE_KEYS := ["headWide", "headLong", "headRound", "jaw", "chin", "cheekbones", "cheeks", "noseWide", "noseLong", "noseTip", "noseUp", "lips", "mouthWide", "eyesBig", "eyeTilt", "browHigh", "earsBig"]
var W = {}
var by_slot = {}

func _ready() -> void:
	W = JSON.parse_string(FileAccess.get_file_as_string("res://data/wardrobe.json"))
	for k in W:
		var it: Dictionary = W[k]
		if not by_slot.has(it.slot): by_slot[it.slot] = []
		by_slot[it.slot].append(it)

const KID_AGES := ["baby", "child", "teen"]
static func is_kid(age: String) -> bool: return age in KID_AGES

## wardrobe items for a slot; cat/g filter, and age hides grown-up items from babies, children and teens
func items(slot: String, cat := "", g := "", age := "") -> Array:
	var kid := is_kid(age)
	return by_slot.get(slot, []).filter(func(it): return (cat == "" or it.cats.has(cat)) and (g == "" or it.g == "u" or it.g == g) and not (kid and it.get("adult", false)))

func _pick(slot: String, cat: String, g: String, age := ""):
	var a = items(slot, cat, g, age)
	if a.is_empty(): a = items(slot, "", g, age)
	return G.choice(a) if a.size() else null

func _pick_id(ids: Array):
	var a := ids.filter(func(i): return W.has(i))
	return W[G.choice(a)] if a.size() else null

## modest pyjamas: a tee/tank/hoodie and soft trousers or shorts (or a kimono for women)
const SLEEP_TOPS := ["toigo_basic_tucked_t_shirt", "joepal_crude_t_shirt_female", "mindfront_tank_top_01", "elvs_hooded_sweat_jacket1", "mindfront_knitted_sweater_01"]
const SLEEP_TOPS_M := ["elvs_crude_t_shirt_male", "elvs_male_logo_tshirt1", "elvs_male_tankshirt1", "elvs_hooded_sweat_jacket1"]
const SLEEP_BOTTOMS := ["toigo_harem_pants", "cortu_jeans_shorts", "cortu_cargo_pants"]
const SLEEP_BOTTOMS_M := ["elvs_male_trouser_short_1", "cortu_cargo_pants", "cortu_jeans_shorts"]
## underwear used when something would otherwise be left bare
const MODEST_TOP := "punkduck_sport_bra"
const MODEST_BOTTOM := "punkduck_sport_briefs"
const MODEST_M := "mindfront_male_swimming_trunks_01"

func _sleep_outfit(g: String, age: String) -> Dictionary:
	var o := {}
	if g == "f" and not is_kid(age) and randf() < .25 and W.has("mindfront_kimono"): o.full = {"id": "mindfront_kimono"}; return o
	var t = _pick_id(SLEEP_TOPS if g == "f" else SLEEP_TOPS_M); var b = _pick_id(SLEEP_BOTTOMS if g == "f" else SLEEP_BOTTOMS_M)
	if t: o.top = {"id": t.id}
	if b: o.bottom = {"id": b.id}
	return o

func _swim_outfit(g: String, age: String) -> Dictionary:
	var o := {}
	if g == "m":
		var tr = _pick("swim", "swim", "m", age)
		if tr: o.under_b = {"id": tr.id}
	else:
		var sw = _pick("swim", "swim", "f", age)
		if sw == null: return o
		match sw.get("cover", "both"):
			"both": o.under = {"id": sw.id}
			"top", "bottom":
				# two-piece: find the matching other half, or any piece covering the other part
				var other := "bottom" if sw.cover == "top" else "top"
				var guess: String = sw.id.replace("_bra", "_slip").replace("_top", "_bottom") if other == "bottom" else sw.id.replace("_slip", "_bra").replace("_bottom", "_top")
				var mate = W.get(guess) if W.has(guess) and W[guess].get("cover") == other else null
				if mate == null: var pool := items("swim", "swim", "f", age).filter(func(x): return x.get("cover") == other); mate = G.choice(pool) if pool.size() else null
				if mate == null: o.under = {"id": sw.id}
				elif other == "bottom": o.under = {"id": sw.id}; o.under_b = {"id": mate.id}
				else: o.under = {"id": mate.id}; o.under_b = {"id": sw.id}
	return o

func random_look(g: String, age: String) -> Dictionary:
	var f = g == "f"
	var hl: Array = items("hair", "", g).filter(func(h): return (h.len == "short") == (not f) or (not f and h.len == "medium" and randf() < .2))
	if hl.is_empty(): hl = items("hair", "", g)
	var face = {}
	for k in FACE_KEYS: face[k] = snappedf(randfn(0, .28), .01)
	var L = {"gender": g, "skin": G.choice(SKINS), "eye": G.choice(EYES), "ethnic": G.choice(["", "", "african", "asian", "caucasian"]),
		"hair": {"style": G.choice(hl).id if hl.size() else "bob02", "c1": G.choice(HAIR_COLS)}, "brows": "eyebrow%03d" % G.rint(1, 12),
		"fat": G.rint(20, 65), "muscle": G.rint(15, 55), "height": snappedf(G.rand(.97, 1.03), .01), "bust": snappedf(G.rand(.8, 1.3), .01), "hips": snappedf(G.rand(.9, 1.15), .01), "face": face}
	if randf() < .15: L.hair.c2 = G.choice(HAIR_COLS); L.hair.ombre = true
	if f and age != "child":
		L.lip = G.choice(LIPS); L.lipAmt = snappedf(G.rand(.3, .9), .05); L.gloss = randf() < .4
		if randf() < .7: L.shadow = G.choice(SHADOWS); L.shadowAmt = snappedf(G.rand(.2, .7), .05)
		if randf() < .6: L.blush = G.choice(BLUSH); L.blushAmt = snappedf(G.rand(.2, .6), .05)
		L.liner = snappedf(G.rand(0, .8), .1)
	L.freckles = randf() < .12
	if age == "elder": L.hair.c1 = G.choice(["#e8e4e0", "#c8c8c8", "#9a9a9e", L.hair.c1])
	return L

func random_outfit(g: String, cat: String, age := "") -> Dictionary:
	var o = {}
	if age == "baby":
		# babies: soft top and trousers, nothing else
		var bt = _pick_id(["toigo_basic_tucked_t_shirt", "mindfront_knitted_sweater_01", "mindfront_knitted_sweater_02"] if g == "f" else ["elvs_crude_t_shirt_male", "mindfront_knitted_sweater_01"])
		var bb = _pick_id(["toigo_harem_pants", "cortu_cargo_pants"])
		if bt: o.top = {"id": bt.id}
		if bb: o.bottom = {"id": bb.id}
		for k in o: o[k].hue = snappedf(randf_range(-.5, .5), .01)
		return o
	var use_full = randf() < (.6 if g == "f" else .35)
	if cat == "swim": o = _swim_outfit(g, age)
	elif cat == "sleep": o = _sleep_outfit(g, age)
	elif use_full:
		var fl = _pick("full", cat, g, age)
		if fl: o.full = {"id": fl.id}
	if not (cat in ["swim", "sleep"]) and not o.has("full"):
		var t = _pick("top", cat, g, age); var b = _pick("bottom", cat, g, age)
		if t: o.top = {"id": t.id}
		if b: o.bottom = {"id": b.id}
	if not (cat in ["swim", "sleep"]):
		var sh = _pick("shoes", cat, g, age)
		if sh: o.shoes = {"id": sh.id}
		if g == "f" and cat in ["formal", "party"] and randf() < (.15 if is_kid(age) else .5): var e = _pick("ears", "", "", age); if e: o.ears = {"id": e.id}
		if randf() < .15: var gl = _pick("glasses", "", "", age); if gl: o.glasses = {"id": gl.id}
	for k in o:
		if randf() < .5: o[k].hue = snappedf(randf_range(-.5, .5), .01)
	return o

func random_outfits(g: String, age := "") -> Dictionary:
	var out = {}
	for c in CATS: out[c] = random_outfit(g, c, age)
	return out

## resolve an outfit to concrete proxy layers: drops grown-up items on kids, adds modest underwear when needed
func layers(look: Dictionary, outfit: Dictionary, age := "") -> Dictionary:
	var o = outfit.duplicate(true)
	var g: String = look.get("gender", "f"); var a: String = look.get("_age", age)
	var kid := is_kid(a)
	for k in o.keys():
		var sel = o[k]
		if typeof(sel) != TYPE_DICTIONARY: continue
		var it = W.get(sel.get("id", ""))
		if it and kid and it.get("adult", false): o.erase(k)
		elif a == "baby" and k in ["shoes", "glasses", "ears", "neck", "wrist", "hat", "socks", "gloves", "outer"]: o.erase(k)
	var cov_top := o.has("full") or o.has("top"); var cov_bot := o.has("full") or o.has("bottom")
	for k in o:
		var it2 = W.get(o[k].get("id", "")) if typeof(o[k]) == TYPE_DICTIONARY else null
		if it2 and it2.slot in ["under", "swim"]:
			var c: String = it2.get("cover", "both")
			if c != "bottom": cov_top = true
			if c != "top": cov_bot = true
	if kid:
		# kids are covered with a tee and shorts rather than underwear
		if not cov_top: var t = _pick_id(["toigo_basic_tucked_t_shirt", "mindfront_tank_top_01"] if g == "f" else ["elvs_crude_t_shirt_male", "mindfront_tank_top_01"]); if t: o.top = {"id": t.id}
		if not cov_bot: var b = _pick_id(["cortu_jeans_shorts", "toigo_harem_pants"]); if b: o.bottom = {"id": b.id}
		return o
	if g == "f":
		if not cov_top and W.has(MODEST_TOP): o.under_t = {"id": MODEST_TOP}
		if not cov_bot and W.has(MODEST_BOTTOM): o.under_m = {"id": MODEST_BOTTOM}
	elif not cov_bot and W.has(MODEST_M): o.under_m = {"id": MODEST_M}
	return o
