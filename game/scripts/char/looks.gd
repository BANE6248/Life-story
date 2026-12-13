extends Node
## Random looks / outfits and wardrobe queries (new MakeHuman-based character system).

const CATS := ["everyday", "formal", "athletic", "party", "sleep", "swim"]
const SKINS := ["#f6dcc8", "#f0cfb4", "#e8b896", "#dca47c", "#c88a5e", "#a8704a", "#8a5634", "#6a3e26", "#4e2c1c", "#f3d6c0"]
const HAIR_COLS := ["#1a1410", "#2e1e14", "#4a2c18", "#6a4022", "#8a5a30", "#a8743c", "#c89a5a", "#e0c080", "#f0e0b0", "#9a3a22", "#c45a30", "#e8e4e0", "#8a8a8e"]
const EYES := ["brown", "brownlight", "blue", "lightblue", "deepblue", "green", "bluegreen", "grey", "ice"]
const LIPS := ["#c0505e", "#a83848", "#d8707a", "#e09080", "#8a2838", "#c86a6a", "#b0506a", "#d0605a"]
const SHADOWS := ["#8a6070", "#6a5a8a", "#a07850", "#5a6a8a", "#b08070", "#4a3a3a", "#c890a0"]
const BLUSH := ["#f08a9a", "#e8907a", "#d87a8a", "#f0a090"]
const FACE_KEYS := ["headWide", "headLong", "headRound", "jaw", "chin", "cheekbones", "cheeks", "noseWide", "noseLong", "noseTip", "noseUp", "lips", "mouthWide", "eyesBig", "eyeTilt", "browHigh", "earsBig"]
const UNDER_F := "punkduck_strin"   # fallbacks resolved at runtime from wardrobe
var W = {}
var by_slot = {}

func _ready() -> void:
	W = JSON.parse_string(FileAccess.get_file_as_string("res://data/wardrobe.json"))
	for k in W:
		var it: Dictionary = W[k]
		if not by_slot.has(it.slot): by_slot[it.slot] = []
		by_slot[it.slot].append(it)

func items(slot: String, cat := "", g := "") -> Array:
	return by_slot.get(slot, []).filter(func(it): return (cat == "" or it.cats.has(cat)) and (g == "" or it.g == "u" or it.g == g))

func _pick(slot: String, cat: String, g: String):
	var a = items(slot, cat, g)
	if a.is_empty(): a = items(slot, "", g)
	return G.choice(a) if a.size() else null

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

func random_outfit(g: String, cat: String) -> Dictionary:
	var o = {}
	var use_full = randf() < (.6 if g == "f" else .35)
	if cat in ["swim"]:
		var sw = _pick("swim", "swim", g)
		if sw: o.under = {"id": sw.id}
	elif cat == "sleep":
		var u = _pick("under", "sleep", g)
		if u: o.under = {"id": u.id}
		if g == "m": var b = _pick("swim", "", "m"); if b: o.under = {"id": b.id}
	elif use_full:
		var fl = _pick("full", cat, g)
		if fl: o.full = {"id": fl.id}
	if not o.has("full") and not o.has("under"):
		var t = _pick("top", cat, g); var b = _pick("bottom", cat, g)
		if t: o.top = {"id": t.id}
		if b: o.bottom = {"id": b.id}
	if not (cat in ["swim", "sleep"]):
		var sh = _pick("shoes", cat, g)
		if sh: o.shoes = {"id": sh.id}
		if g == "f" and cat in ["formal", "party"] and randf() < .5: var e = _pick("ears", "", ""); if e: o.ears = {"id": e.id}
		if randf() < .15: var gl = _pick("glasses", "", ""); if gl: o.glasses = {"id": gl.id}
	for k in o:
		if randf() < .5: o[k].hue = snappedf(randf_range(-.5, .5), .01)
	return o

func random_outfits(g: String, _age: String) -> Dictionary:
	var out = {}
	for c in CATS: out[c] = random_outfit(g, c)
	return out

## resolve an outfit to concrete proxy layers (adds modesty underwear when needed)
func layers(look: Dictionary, outfit: Dictionary) -> Dictionary:
	var o = outfit.duplicate(true)
	var g: String = look.get("gender", "f")
	var covered_top: bool = o.has("full") or o.has("top")
	var covered_bot: bool = o.has("full") or o.has("bottom")
	if not o.has("under") and (not covered_top or not covered_bot):
		var u = _pick("under", "sleep", g) if g == "f" else _pick("swim", "", "m")
		if u: o.under = {"id": u.id}
	return o
