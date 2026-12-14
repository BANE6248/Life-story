class_name SimView
extends Node3D
## Visual for one sim: Avatar (rebuilt when look/outfit change), movement smoothing, animation mapping,
## facial expressions, selection plumbob, thought bubble, pick collider.

const ANIM_MAP := {
	"idle": "idle", "idle2": "idle2", "walk": "walk", "run": "run", "sit": "sit_idle", "sleep": "lie", "lie": "lie", "bath": "lie",
	"talk": "talk", "talk2": "talk2", "talk_sit": "talk", "laugh": "laugh", "cheer": "cheer", "happy": "happy", "sad": "sad", "cry": "cry", "angry": "angry",
	"hug": "hold_baby", "kiss": "talk2", "fight": "punch", "punch": "punch", "dance": "dance", "dance2": "dance2", "dance3": "dance3", "dance4": "dance4", "moonwalk": "moonwalk",
	"eat": "eat", "drink": "drink", "coffee": "coffee", "counter": "counter", "cook": "cook", "mix": "mix", "pickup": "garden", "garden": "garden", "plant": "plant",
	"wash": "wash", "clean": "clean", "mop": "mop", "sweep": "sweep", "type": "type", "read": "think", "read_sit": "think", "tv": "tv", "piano": "piano", "violin": "violin",
	"paint": "paint", "chalkboard": "chalkboard", "yoga": "yoga", "lift": "lift", "flex": "flex", "stretch": "stretch", "jumping_jacks": "jumping_jacks", "look": "look",
	"think": "think", "phone": "phone", "dial": "dial", "hold_baby": "hold_baby", "fish": "fish", "wave": "wave", "bow": "bow", "handshake": "handshake",
	"brush_teeth": "brush_teeth", "mirror": "mirror", "admire": "look", "bored": "bored", "scared": "scared", "upset": "upset",
}
const SEATED_OK := ["sit_idle", "type", "piano", "tv", "eat", "eat2", "think", "talk", "talk2", "drink", "coffee", "phone", "laugh", "sad", "cry", "violin", "drums", "sew"]
var sim_id := -1
var avatar: Avatar
var key := ""
var cur_clip := ""
var plumbob: MeshInstance3D
var bubble: Label3D
var _blink_t := 2.0
var _talk_t := 0.0
var _pending := false
var _onscreen := true   # off-screen sims skip animation/skeleton/expression work (drawing is already frustum-culled)
var _key_t := 0.0   # look/outfit change check is throttled (JSON of the whole look is not free on a phone)
static var _build_queue: Array = []
static var _building := false

func setup(s: Dictionary) -> void:
	sim_id = s.id
	position = Vector3(s.x, 0, s.y)
	var body := StaticBody3D.new(); var cs := CollisionShape3D.new(); var cap := CapsuleShape3D.new(); cap.radius = .28; cap.height = 1.7
	cs.shape = cap; cs.position.y = .85; body.add_child(cs); body.set_meta("sim", s.id); add_child(body)
	plumbob = MeshInstance3D.new(); var pm := PrismMesh.new(); pm.size = Vector3(.16, .26, .16); plumbob.mesh = pm
	var m := StandardMaterial3D.new(); m.albedo_color = Color(.2, 1, .35, .9); m.emission_enabled = true; m.emission = Color(.1, .9, .3); m.emission_energy_multiplier = 1.4; m.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA; m.roughness = .2
	plumbob.material_override = m; plumbob.visible = false; add_child(plumbob)
	var low := MeshInstance3D.new(); low.mesh = pm; low.rotation_degrees.z = 180; low.position.y = -.26; low.material_override = m; plumbob.add_child(low)
	bubble = Label3D.new(); bubble.font_size = 96; bubble.pixel_size = .0032; bubble.billboard = BaseMaterial3D.BILLBOARD_ENABLED; bubble.no_depth_test = true; bubble.outline_size = 18; bubble.visible = false; add_child(bubble)
	var vn := VisibleOnScreenNotifier3D.new(); vn.aabb = AABB(Vector3(-.7, 0, -.7), Vector3(1.4, 2.4, 1.4))
	vn.screen_entered.connect(_set_onscreen.bind(true)); vn.screen_exited.connect(_set_onscreen.bind(false)); add_child(vn)
	_request_build(s)

func _set_onscreen(v: bool) -> void:
	_onscreen = v
	if avatar and avatar.anim: avatar.anim.active = v

static func outfit_for(s: Dictionary) -> Dictionary:
	var cat: String = s.get("outfitCat", "everyday")
	var of: Dictionary = s.get("outfits", {})
	return of.get(cat, of.get("everyday", {}))

func _key_of(s: Dictionary) -> String:
	return "%s|%s|%s|%d|%d|%s" % [JSON.stringify(s.look), JSON.stringify(outfit_for(s)), s.age, int(s.fat / 4.0), int(s.muscle / 4.0), str(s.get("pregnant") != null)]

func _request_build(s: Dictionary) -> void:
	if _pending: return
	_pending = true; _build_queue.append(self)
	if not _building: _pump.call_deferred()

static func _pump() -> void:
	_building = true
	while _build_queue.size():
		var v = _build_queue.pop_front()
		if not is_instance_valid(v): continue
		var s = G.sim_by_id(v.sim_id)
		if s: v._build(s)
		await v.get_tree().process_frame
	_building = false

func _build(s: Dictionary) -> void:
	_pending = false
	key = _key_of(s)
	var look: Dictionary = s.look.duplicate(true)
	look.fat = s.fat; look.muscle = s.muscle; look._age = s.age
	if s.get("pregnant"): look.preg = clampf((G.S.t - s.pregnant.t0) / (3.0 * G.DAY), .2, 1.0)
	if avatar == null: avatar = Avatar.new(); add_child(avatar)
	avatar.build(look, s.age, Looks.layers(look, outfit_for(s)))
	var sc := 1.0
	if s.age == "teen": sc = .96
	avatar.scale = Vector3.ONE * sc
	cur_clip = ""
	if avatar.anim: avatar.anim.active = _onscreen

func sync(s: Dictionary, dt: float) -> void:
	_key_t -= dt
	if avatar and _key_t <= 0:
		_key_t = .3
		if _key_of(s) != key: _request_build(s)
	var target := Vector3(s.x, float(s.get("lift", 0.0)), s.y)
	var d := target - position
	if d.length() > 2.5: position = target
	else: position = position.lerp(target, clampf(dt * 14.0, 0, 1))
	var face: float = s.get("face", 0.0)
	rotation.y = lerp_angle(rotation.y, face, clampf(dt * 10.0, 0, 1))
	var selected: bool = s.id == G.S.get("selId")
	plumbob.visible = selected and Sim.is_playable(s)
	if plumbob.visible: plumbob.position.y = 2.15 * avatar.scale.y if avatar else 2.1; plumbob.rotate_y(dt * 1.5)
	var show_b: bool = s.get("bubble") != null and float(s.get("bubbleUntil", 0)) > G.S.t
	bubble.visible = show_b
	if show_b: bubble.text = str(s.bubble); bubble.position.y = 2.0
	if avatar == null or avatar.anim == null or not _onscreen: return
	_animate(s, dt)

func _animate(s: Dictionary, dt: float) -> void:
	var a: String = s.get("anim", "idle")
	var clip: String = ANIM_MAP.get(a, a)
	if a == "idle" and (s.id % 3 == 1): clip = "idle2"
	if s.get("seatH") != null and not (clip in SEATED_OK): clip = "sit_idle"
	if s.age == "baby": clip = "lie"
	if not avatar.anim.has_animation(clip): clip = "idle"
	if clip != cur_clip:
		cur_clip = clip; avatar.anim.play(clip, .3)
	var spd := 1.0
	if a == "walk": spd = 1.05
	avatar.anim.speed_scale = spd * float(G.S.get("_animSpeed", 1.0))
	# lying anims sit on the floor: lift from bed/bath handled by node height; seat height via pelvis offset
	if s.get("seatH") != null and clip in SEATED_OK:
		avatar.position.y = float(s.seatH) - .45
	else: avatar.position.y = 0.0
	# face
	_blink_t -= dt
	var blink := 0.0
	if _blink_t < 0: blink = 1.0
	if _blink_t < -.12: _blink_t = randf_range(2.0, 5.0)
	if a in ["sleep", "lie"] and s.get("cur") and s.cur.get("sleeping"): blink = 1.0
	avatar.set_expression("blink", blink)
	var emo: String = s.get("emotion", "fine")
	avatar.set_expression("smile", .7 if emo in ["happy", "playful", "flirty", "confident", "energized"] or clip in ["laugh", "cheer", "happy", "dance", "dance2"] else 0.0)
	avatar.set_expression("frown", .6 if emo in ["sad", "tense", "uncomfortable"] or clip in ["cry", "sad"] else 0.0)
	avatar.set_expression("browsSad", .7 if emo in ["sad", "embarrassed"] or clip == "cry" else 0.0)
	avatar.set_expression("browsDown", .7 if emo == "angry" or clip == "angry" else 0.0)
	if clip in ["talk", "talk2", "phone", "angry", "laugh"]:
		_talk_t += dt * 9.0
		avatar.set_expression("open", clampf(sin(_talk_t) * .5 + sin(_talk_t * 2.3) * .3, 0, .55))
	else: avatar.set_expression("open", .25 if clip in ["eat", "cheer"] and sin(Time.get_ticks_msec() * .006) > 0 else 0.0)
