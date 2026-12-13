class_name CamRig
extends Node3D
## Sims-style orbit camera: one-finger pan, two-finger pinch zoom / twist rotate / vertical tilt; mouse fallback.

signal tapped(pos: Vector2)
signal drag_started(pos: Vector2)
signal dragged(pos: Vector2, prev: Vector2)
signal drag_ended(pos: Vector2)

var cam: Camera3D
var target := Vector3(10, 0, 8)
var yaw := deg_to_rad(35.0)
var pitch := deg_to_rad(48.0)
var dist := 14.0
var min_dist := 2.2
var max_dist := 40.0
var bounds := Rect2(-6, -6, 34, 30)
var capture_drag := false   # when true, one-finger drags are forwarded (build/buy) instead of panning
var input_enabled := true
var _touches := {}
var _gesture := {}
var _smooth_t := Vector3.ZERO
var _vel := Vector2.ZERO

func _ready() -> void:
	cam = Camera3D.new(); cam.fov = 42; cam.near = .08; cam.far = 400; add_child(cam); cam.current = true
	_smooth_t = target

func focus(p: Vector3, d := -1.0) -> void:
	target = Vector3(p.x, 0, p.z)
	if d > 0: dist = d

func _process(dt: float) -> void:
	if _touches.is_empty() and _vel.length() > .01:
		target += Vector3(_vel.x, 0, _vel.y) * dt; _vel = _vel.lerp(Vector2.ZERO, clampf(dt * 5.0, 0, 1))
	target.x = clampf(target.x, bounds.position.x, bounds.end.x); target.z = clampf(target.z, bounds.position.y, bounds.end.y)
	dist = clampf(dist, min_dist, max_dist); pitch = clampf(pitch, deg_to_rad(12), deg_to_rad(82))
	_smooth_t = _smooth_t.lerp(target, clampf(dt * 10.0, 0, 1))
	var look_h := lerpf(1.0, .3, clampf((dist - 3.0) / 10.0, 0, 1))
	var off := Vector3(sin(yaw) * cos(pitch), sin(pitch), cos(yaw) * cos(pitch)) * dist
	cam.global_position = _smooth_t + Vector3(0, look_h, 0) + off
	cam.look_at(_smooth_t + Vector3(0, look_h, 0))

func ground_point(sp: Vector2, h := 0.0) -> Variant:
	var o := cam.project_ray_origin(sp); var d := cam.project_ray_normal(sp)
	if absf(d.y) < 1e-4: return null
	var t := (h - o.y) / d.y
	if t < 0: return null
	return o + d * t

func _unhandled_input(e: InputEvent) -> void:
	if not input_enabled: return
	if e is InputEventScreenTouch:
		if e.pressed:
			_touches[e.index] = {"p": e.position, "p0": e.position, "t0": Time.get_ticks_msec()}
			_vel = Vector2.ZERO
			if _touches.size() == 1: _gesture = {"type": "one", "moved": false, "start": e.position, "t0": Time.get_ticks_msec()}
			elif _touches.size() == 2:
				if _gesture.get("dragging"): drag_ended.emit(e.position)
				var ps: Array = _touches.values(); var a: Vector2 = ps[0].p; var b: Vector2 = ps[1].p
				_gesture = {"type": "two", "d": a.distance_to(b), "ang": (b - a).angle(), "my": (a.y + b.y) / 2}
		else:
			var t = _touches.get(e.index); _touches.erase(e.index)
			if _gesture.get("type") == "one" and t:
				if _gesture.get("dragging"): drag_ended.emit(e.position)
				elif not _gesture.moved and Time.get_ticks_msec() - _gesture.t0 < 600: tapped.emit(e.position)
				_gesture = {}
			elif _gesture.get("type") == "two" and _touches.is_empty(): _gesture = {}
		get_viewport().set_input_as_handled()
	elif e is InputEventScreenDrag:
		var t = _touches.get(e.index)
		if not t: return
		var prev: Vector2 = t.p; t.p = e.position
		if _gesture.get("type") == "one":
			if not _gesture.moved and e.position.distance_to(_gesture.start) > 12: _gesture.moved = true
			if not _gesture.moved: return
			if capture_drag:
				if not _gesture.get("dragging"): _gesture.dragging = true; drag_started.emit(_gesture.start)
				dragged.emit(e.position, prev); return
			var g0 = ground_point(prev); var g1 = ground_point(e.position)
			if g0 != null and g1 != null:
				var dv: Vector3 = g0 - g1; target += dv
				_vel = _vel.lerp(Vector2(dv.x, dv.z) / maxf(get_process_delta_time(), .008), .35)
		elif _gesture.get("type") == "two" and _touches.size() >= 2:
			var ps: Array = _touches.values(); var a: Vector2 = ps[0].p; var b: Vector2 = ps[1].p
			var d := a.distance_to(b); var ang := (b - a).angle(); var my := (a.y + b.y) / 2
			dist *= _gesture.d / maxf(1.0, d)
			yaw -= wrapf(ang - _gesture.ang, -PI, PI)
			pitch += (my - _gesture.my) * .004
			_gesture.d = d; _gesture.ang = ang; _gesture.my = my
		get_viewport().set_input_as_handled()
	elif e is InputEventMouseButton and not DisplayServer.is_touchscreen_available():
		if e.button_index == MOUSE_BUTTON_WHEEL_UP and e.pressed: dist *= .9
		elif e.button_index == MOUSE_BUTTON_WHEEL_DOWN and e.pressed: dist *= 1.1
	elif e is InputEventKey and e.pressed:
		match e.keycode:
			KEY_Q: yaw -= .25
			KEY_E: yaw += .25
			KEY_W: target -= Vector3(sin(yaw), 0, cos(yaw))
			KEY_S: target += Vector3(sin(yaw), 0, cos(yaw))
			KEY_A: target -= Vector3(cos(yaw), 0, -sin(yaw))
			KEY_D: target += Vector3(cos(yaw), 0, -sin(yaw))
