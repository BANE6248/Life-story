extends Node
## Static game data (ported from legacy/web/src/data.js + catalog3d.js via data/legacy_data.json).

var OBJ = {}
var CATS = []
var DYN = {}
var FLOORS = []
var WALLS = []
var TRAITS = {}
var SKILLS = {}
var SKILL_XP = []
var EMO = {}
var CAREERS = {}
var ASP = {}
var REWARDS = []
var SOCIAL = []
var SOCIAL_CATS = []
var PET_BREEDS = {}
var PET_TRAITS = []
var MEALS = []
var GRILL_MEALS = []
var DRINKS = []
var CROPS = []
var NAMES_M = []
var NAMES_F = []
var SURNAMES = []
var PET_NAMES = []
var CLUB_ACTS = []
var CLUB_PERKS = []
var LOT_TYPES = {}
var MODEL_VARIANTS = {}
var MODEL_OPTS = {}
var FLOOR_TEX = {}
var WALL_TEX = {}
var SKIN = []
var HAIRC = []
var EYEC = []
var CLOTH_COLORS = []
var OUTFIT_CATS = []
var WALL_PRICE = 20
var DOOR_PRICE = 150
var WINDOW_PRICE = 90
var DAYN = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"]
var WEEKDAYS = [1, 2, 3, 4, 5]
const WALL_H := 2.2

func _ready() -> void:
	var raw: Dictionary = JSON.parse_string(FileAccess.get_file_as_string("res://data/legacy_data.json"))
	for k in raw:
		if k in self: set(k, raw[k])
	# data-function bridge: ASP goals + SOCIAL conditions are stored as JS source; DataFns maps them
	_bind_fns(ASP); _bind_fns(SOCIAL)
	# numeric ids in JSON arrive as floats; normalise a few integer fields
	for id in OBJ:
		var d: Dictionary = OBJ[id]
		for f in ["w", "d", "price"]:
			if d.has(f): d[f] = int(d[f])
	# career work days are matched with Array.has(int), which never equals a JSON float (1 != 1.0 there):
	# without this nobody ever went to work
	for id in CAREERS:
		var c: Dictionary = CAREERS[id]
		c.days = c.days.map(func(x): return int(x))
		c.start = int(c.start)

func _bind_fns(v) -> void:
	if v is Dictionary:
		for k in v.keys():
			var x = v[k]
			if x is Dictionary and x.has("__fn"): v[k] = DataFns.get_fn(x["__fn"])
			else: _bind_fns(x)
	elif v is Array:
		for i in v.size():
			var x = v[i]
			if x is Dictionary and x.has("__fn"): v[i] = DataFns.get_fn(x["__fn"])
			else: _bind_fns(x)
