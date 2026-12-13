extends Node3D
# Generic screenshot viewer: reads args after "--" : key=value
var args := {}
func _ready():
	for a in OS.get_cmdline_user_args():
		var kv = a.split("=", true, 1); args[kv[0]] = kv[1] if kv.size() > 1 else "1"
	var env := Environment.new()
	var sky := Sky.new(); var pm := PanoramaSkyMaterial.new(); pm.panorama = load("res://assets/hdr/" + args.get("hdr", "kloofendal_48d_partly_cloudy_puresky") + ".hdr"); sky.sky_material = pm
	env.background_mode = Environment.BG_SKY if args.get("bg", "sky") == "sky" else Environment.BG_COLOR; env.background_color = Color(0.55, 0.6, 0.66); env.sky = sky
	env.ambient_light_source = Environment.AMBIENT_SOURCE_SKY; env.reflected_light_source = Environment.REFLECTION_SOURCE_SKY
	env.tonemap_mode = Environment.TONE_MAPPER_AGX; env.tonemap_exposure = float(args.get("exp", "1.0"))
	env.ssao_enabled = true; env.glow_enabled = true; env.glow_intensity = 0.3
	var we := WorldEnvironment.new(); we.environment = env; add_child(we)
	var sun := DirectionalLight3D.new(); sun.rotation_degrees = Vector3(-38, 35, 0); sun.light_energy = float(args.get("sun", "2.2")); sun.shadow_enabled = true; sun.light_color = Color(1, 0.95, 0.88); add_child(sun)
	var floor := MeshInstance3D.new(); var pl := PlaneMesh.new(); pl.size = Vector2(20, 20); floor.mesh = pl; var fm := StandardMaterial3D.new(); fm.albedo_color = Color(0.45, 0.42, 0.4); fm.roughness = 0.8; floor.material_override = fm; add_child(floor)
	var scn: Node = null
	if args.has("scene") and load(args["scene"]) != null:
		scn = load(args["scene"]).new() if args["scene"].ends_with(".gd") else load(args["scene"]).instantiate()
		add_child(scn)
		if scn.has_method("setup"): scn.setup(args)
	var cam := Camera3D.new(); add_child(cam)
	var cp = args.get("cam", "0,1.5,3").split_floats(","); var ct = args.get("look", "0,1,0").split_floats(",")
	cam.position = Vector3(cp[0], cp[1], cp[2]); cam.look_at(Vector3(ct[0], ct[1], ct[2])); cam.fov = float(args.get("fov", "35"))
	for i in int(args.get("frames", "8")): await get_tree().process_frame
	await RenderingServer.frame_post_draw
	get_viewport().get_texture().get_image().save_png(args.get("out", "/home/claude/ls/tests/shot.png")); print("SAVED"); get_tree().quit()
