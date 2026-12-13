class_name PetView
extends Node3D
## Procedural cat/dog with simple gait animation.

var pet_id := -1
var legs: Array[Node3D] = []
var tail: Node3D
var head: Node3D
var body: Node3D
var _t := 0.0

func setup(p: Dictionary) -> void:
	pet_id = p.id; position = Vector3(p.x, 0, p.y)
	var dog: bool = p.kind == "dog"
	var s: float = p.get("size", 1.0) * (1.0 if dog else .8)
	var fur := StandardMaterial3D.new(); fur.albedo_color = Color(p.get("c1", "#a07040")); fur.roughness = .95
	fur.albedo_texture = load("res://assets/tex/knitted_fleece_diff.jpg"); fur.uv1_triplanar = true; fur.uv1_scale = Vector3.ONE * 6
	var fur2 := fur.duplicate(); fur2.albedo_color = Color(p.get("c2", "#e8d8c0"))
	var eye := StandardMaterial3D.new(); eye.albedo_color = Color(.05, .04, .03); eye.roughness = .1
	var nose := StandardMaterial3D.new(); nose.albedo_color = Color(.08, .06, .06); nose.roughness = .3
	body = Node3D.new(); body.scale = Vector3.ONE * s; add_child(body)
	var torso := ObjBuilder.sph(body, .2, Vector3(0, .42, 0), fur, Vector3(.85, .8, 1.6 if dog else 1.5))
	ObjBuilder.sph(body, .16, Vector3(0, .38, .12), fur2, Vector3(.8, .7, 1.2))
	head = Node3D.new(); head.position = Vector3(0, .62, .34); body.add_child(head)
	ObjBuilder.sph(head, .13, Vector3.ZERO, fur, Vector3(1, .95, 1.05))
	ObjBuilder.sph(head, .07, Vector3(0, -.03, .12), fur2, Vector3(.9, .75, 1.3 if dog else .9))
	ObjBuilder.sph(head, .022, Vector3(0, -.01, .2 if dog else .17), nose)
	for x in [-.05, .05]: ObjBuilder.sph(head, .02, Vector3(x, .03, .11), eye)
	for x in [-1, 1]:
		var ear := MeshInstance3D.new(); var pr := PrismMesh.new(); pr.size = Vector3(.08, .12, .03); ear.mesh = pr; ear.material_override = fur
		ear.position = Vector3(x * .07, .12, 0); ear.rotation_degrees = Vector3(0, 0, x * -15 + (0 if (not dog or p.get("ears") == "up") else x * 70)); head.add_child(ear)
	for i in 4:
		var leg := Node3D.new(); leg.position = Vector3((-1 if i % 2 == 0 else 1) * .09, .34, (.2 if i < 2 else -.2)); body.add_child(leg)
		ObjBuilder.cyl(leg, .035, .03, .34, Vector3(0, -.17, 0), fur); ObjBuilder.sph(leg, .035, Vector3(0, -.34, .015), fur2, Vector3(1, .6, 1.3))
		legs.append(leg)
	tail = Node3D.new(); tail.position = Vector3(0, .5, -.3); body.add_child(tail)
	ObjBuilder.cyl(tail, .02, .035, .3, Vector3(0, .1, -.1), fur, Vector3(-.8, 0, 0))
	for mi in find_children("*", "MeshInstance3D", true, false): mi.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_ON
	var sb := StaticBody3D.new(); var cs := CollisionShape3D.new(); var bs := BoxShape3D.new(); bs.size = Vector3(.4, .6, .8) * s; cs.shape = bs; cs.position.y = .3; sb.add_child(cs); sb.set_meta("pet", p.id); add_child(sb)

func sync(p: Dictionary, dt: float) -> void:
	var target := Vector3(p.x, 0, p.y)
	var moving := position.distance_to(target) > .01
	position = position.lerp(target, clampf(dt * 12, 0, 1))
	rotation.y = lerp_angle(rotation.y, p.get("face", 0.0), clampf(dt * 8, 0, 1))
	var a: String = p.get("anim", "idle")
	_t += dt * (14.0 if a == "run" else 8.0)
	for i in legs.size():
		var ph := 0.0 if i in [0, 3] else PI
		legs[i].rotation.x = sin(_t + ph) * .6 if a in ["walk", "run", "play"] else 0.0
	tail.rotation.y = sin(_t * 1.5) * (.7 if a in ["happy", "play"] else .2)
	var sitting := a in ["sit", "sleep", "eat"]
	body.rotation.x = lerpf(body.rotation.x, -.35 if a == "sit" else 0.0, dt * 6)
	body.position.y = lerpf(body.position.y, -.18 if a == "sleep" else 0.0, dt * 6)
	head.rotation.x = .5 if a == "eat" else (sin(_t * .3) * .1)
