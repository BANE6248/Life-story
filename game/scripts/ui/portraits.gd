class_name Portraits
extends Node
## Renders sim head portraits (and object thumbnails) off-screen into cached textures.

static var I: Portraits
var vp: SubViewport
var cam: Camera3D
var stage: Node3D
var cache := {}
var _q: Array = []
var _busy := false

func _ready() -> void:
	I = self
	vp = SubViewport.new(); vp.size = Vector2i(192, 192); vp.transparent_bg = true; vp.own_world_3d = true; vp.msaa_3d = Viewport.MSAA_4X
	vp.render_target_update_mode = SubViewport.UPDATE_DISABLED; add_child(vp)
	var env := Environment.new(); env.background_mode = Environment.BG_CLEAR_COLOR; env.ambient_light_source = Environment.AMBIENT_SOURCE_COLOR
	env.ambient_light_color = Color(1, .96, .97); env.ambient_light_energy = .55; env.tonemap_mode = Environment.TONE_MAPPER_AGX
	var we := WorldEnvironment.new(); we.environment = env; vp.add_child(we)
	var key := DirectionalLight3D.new(); key.rotation_degrees = Vector3(-25, 30, 0); key.light_energy = 1.6; vp.add_child(key)
	var rim := DirectionalLight3D.new(); rim.rotation_degrees = Vector3(-10, 200, 0); rim.light_energy = 1.2; rim.light_color = Color(1, .85, .9); vp.add_child(rim)
	cam = Camera3D.new(); cam.fov = 24; vp.add_child(cam)
	stage = Node3D.new(); vp.add_child(stage)

static func sim_key(s: Dictionary) -> String:
	return "%s|%s|%s|%d" % [JSON.stringify(s.look), s.age, JSON.stringify(SimView.outfit_for(s).get("hair", "")), int(s.get("fat", 0) / 10.0)]

static func deliver(target, tex: Texture2D) -> void:
	if target is Callable:
		if target.is_valid(): target.call(tex)
	elif is_instance_valid(target):
		if target is TextureRect: target.texture = tex
		elif target is Button: target.icon = tex

func portrait(s: Dictionary, cb) -> void:
	var k := "p" + sim_key(s)
	if cache.has(k): deliver(cb, cache[k]); return
	_q.append([k, "sim", s.duplicate(true), cb]); _pump()

func thumb_obj(type: String, v: int, cb) -> void:
	var k := "o_%s_%d" % [type, v]
	if cache.has(k): deliver(cb, cache[k]); return
	_q.append([k, "obj", {"type": type, "v": v}, cb]); _pump()

func _pump() -> void:
	if _busy: return
	_busy = true
	while _q.size():
		var job = _q.pop_front()
		if cache.has(job[0]): deliver(job[3], cache[job[0]]); continue
		if not (job[3] is Callable) and not is_instance_valid(job[3]): continue
		var tex := await _render(job[1], job[2])
		if tex: cache[job[0]] = tex
		deliver(job[3], tex)
	_busy = false

func _render(kind: String, data: Dictionary) -> Texture2D:
	for c in stage.get_children(): c.queue_free()
	await get_tree().process_frame
	if kind == "sim":
		var a := Avatar.new(); stage.add_child(a)
		var look: Dictionary = data.look.duplicate(true); look.fat = data.get("fat", 0); look.muscle = data.get("muscle", 0)
		var age: String = "child" if data.age == "baby" else data.age
		a.build(look, age, Looks.layers(look, SimView.outfit_for(data), age))
		if a.anim and a.anim.has_animation("idle"): a.anim.play("idle"); a.anim.seek(.5, true)
		a.set_expression("smile", .45)
		var head := a.head_position()
		cam.fov = 22; cam.position = head + Vector3(.06, .02, .95); cam.look_at(head + Vector3(0, -.025, 0))
	else:
		var o := {"id": 0, "type": data.type, "x": 0, "y": 0, "rot": 0, "v": data.v, "state": {"on": true}, "users": []}
		var n := ObjBuilder.build(Game.I.world if Game.I else null, o, {})
		stage.add_child(n)
		for sb in n.find_children("*", "StaticBody3D", true, false): sb.queue_free()
		await get_tree().process_frame
		var bb := ObjBuilder._local_aabb(n)
		var c := bb.get_center(); var r := maxf(bb.size.length() * .5, .2)
		cam.fov = 30; cam.position = c + Vector3(.75, .55, 1.0).normalized() * r / sin(deg_to_rad(15)) * 1.05; cam.look_at(c)
	vp.render_target_update_mode = SubViewport.UPDATE_ONCE
	await RenderingServer.frame_post_draw
	var img := vp.get_texture().get_image()
	return ImageTexture.create_from_image(img)
