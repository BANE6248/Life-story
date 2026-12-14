class_name LoadingScreen
extends CanvasLayer
## Full-screen loading overlay with a progress bar, shown while a lot, a save or Create-a-Sim is being built, so the
## player never stares at a frozen frame. Work that feeds it must yield (await a frame) between steps.
##   Game.I.loading.begin("Moving in…"); ...; loading.step(0.5, "Furnishing the house"); await loading.frame(); ...; loading.end()

const TIPS := [
	"Tap a Sim, then tap an object or another Sim to see what they can do.",
	"Pink PLAY buttons start a mini-game: a good score boosts skills, money and mood.",
	"Drag with one finger to turn the camera, two fingers to move and zoom.",
	"Fast-forward skips ahead while everyone sleeps or is at work.",
	"The 🧱 button cycles walls: cut away, up, or down.",
	"Keep an eye on the needs bars: a happy Sim learns and earns faster.",
	"Text too small? Menu → Text size.",
	"Use the phone to call friends, find a job, join clubs or order a pizza.",
]

var bar: ProgressBar
var title_l: Label
var status_l: Label
var tip_l: Label
var _target := 0.0
var _active := false
var _t := 0.0

func _ready() -> void:
	layer = 50
	var root := Control.new(); root.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT); root.theme = UIK.make_theme(); add_child(root)
	root.mouse_filter = Control.MOUSE_FILTER_STOP   # swallow taps while loading
	var bg := TextureRect.new(); bg.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	bg.expand_mode = TextureRect.EXPAND_IGNORE_SIZE; bg.stretch_mode = TextureRect.STRETCH_KEEP_ASPECT_COVERED
	if ResourceLoader.exists("res://assets/ui/title_bg.jpg"): bg.texture = load("res://assets/ui/title_bg.jpg")
	root.add_child(bg)
	var veil := ColorRect.new(); veil.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT); veil.color = Color(1, .93, .96, .82); root.add_child(veil)
	var v := UIK.vbox([], 14); v.alignment = BoxContainer.ALIGNMENT_CENTER; v.custom_minimum_size = Vector2(560, 0)
	title_l = UIK.lbl("Loading…", "Title", 34); title_l.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	bar = ProgressBar.new(); bar.max_value = 1.0; bar.show_percentage = false; bar.custom_minimum_size = Vector2(560, 22)
	var fill := UIK.sbox(UIK.ACCENT, 11); fill.content_margin_top = 0; fill.content_margin_bottom = 0; bar.add_theme_stylebox_override("fill", fill)
	var bgs := UIK.sbox(Color(1, 1, 1, .85), 11, Color(.93, .8, .86)); bgs.content_margin_top = 0; bgs.content_margin_bottom = 0; bar.add_theme_stylebox_override("background", bgs)
	status_l = UIK.lbl("", "Bold", 20); status_l.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	tip_l = UIK.lbl("", "", 18); tip_l.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER; tip_l.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	tip_l.add_theme_color_override("font_color", UIK.SOFT); tip_l.custom_minimum_size = Vector2(560, 0)
	v.add_child(title_l); v.add_child(bar); v.add_child(status_l); v.add_child(tip_l)
	root.add_child(v); UIK.pin(v, Control.PRESET_CENTER)
	visible = false

func begin(title: String, status := "") -> void:
	title_l.text = title; status_l.text = status; tip_l.text = "💡 " + TIPS[randi() % TIPS.size()]
	_target = 0.0; bar.value = 0.0; _active = true; visible = true

## move the bar to p (0..1) and say what is happening; the caller then awaits frame() so it gets drawn
func step(p: float, status := "") -> void:
	_target = maxf(_target, clampf(p, 0.0, 1.0))
	bar.value = maxf(bar.value, _target - .25)   # big jumps still show progress if the next frame is slow
	if status != "": status_l.text = status

## let one frame render (call between heavy steps)
func frame() -> void:
	await get_tree().process_frame
	await get_tree().process_frame

func end() -> void:
	_target = 1.0; bar.value = 1.0; _active = false
	var tw := create_tween(); tw.tween_interval(.15); tw.tween_callback(func(): if not _active: visible = false)

func is_active() -> bool: return _active

func _process(dt: float) -> void:
	if not visible: return
	bar.value = move_toward(bar.value, _target, dt * 1.5)
	_t += dt
	if _t > 6.0: _t = 0.0; tip_l.text = "💡 " + TIPS[randi() % TIPS.size()]
