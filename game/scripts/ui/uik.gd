class_name UIK
extends RefCounted
## UI kit: theme (rose/blush glass look), widget helpers, emoji-aware fonts.

const ACCENT := Color("#ff4f8b")
const ACCENT2 := Color("#b86cff")
const INK := Color("#3b2733")
const SOFT := Color("#8a6f7d")
const PANEL := Color(1, .975, .985, .9)
const GOOD := Color("#4fd18b")
const MID := Color("#f2c94c")
const BAD := Color("#ff6b6b")
static var theme: Theme
static var font: FontVariation
static var font_bold: FontVariation
static var font_title: FontVariation

static func make_theme() -> Theme:
	if theme: return theme
	var emoji: FontFile = load("res://assets/fonts/NotoColorEmoji.ttf")
	var base: FontFile = load("res://assets/fonts/Nunito-var.ttf")
	base.fallbacks = [emoji]
	font = FontVariation.new(); font.base_font = base; font.variation_opentype = {"wght": 600}
	font_bold = FontVariation.new(); font_bold.base_font = base; font_bold.variation_opentype = {"wght": 800}
	var pf: FontFile = load("res://assets/fonts/PlayfairDisplay-var.ttf"); pf.fallbacks = [emoji]
	font_title = FontVariation.new(); font_title.base_font = pf; font_title.variation_opentype = {"wght": 700}
	var t := Theme.new(); t.default_font = font; t.default_font_size = 17
	var sb := sbox(PANEL, 18); sb.shadow_color = Color(.3, .1, .2, .18); sb.shadow_size = 10; sb.shadow_offset = Vector2(0, 3)
	t.set_stylebox("panel", "PanelContainer", sb)
	t.set_stylebox("panel", "Panel", sb)
	# buttons
	var bn := sbox(Color(1, 1, 1, .95), 14, Color(.93, .82, .87)); var bh := sbox(Color("#fff0f5"), 14, ACCENT.lightened(.3)); var bp := sbox(ACCENT.lightened(.75), 14, ACCENT)
	for s in [bn, bh, bp]: s.content_margin_left = 12; s.content_margin_right = 12; s.content_margin_top = 7; s.content_margin_bottom = 7
	t.set_stylebox("normal", "Button", bn); t.set_stylebox("hover", "Button", bh); t.set_stylebox("pressed", "Button", bp); t.set_stylebox("focus", "Button", StyleBoxEmpty.new())
	t.set_stylebox("disabled", "Button", sbox(Color(.95, .93, .94, .7), 14))
	t.set_color("font_color", "Button", INK); t.set_color("font_hover_color", "Button", INK); t.set_color("font_pressed_color", "Button", ACCENT.darkened(.3)); t.set_color("font_disabled_color", "Button", SOFT)
	t.set_color("font_color", "Label", INK)
	t.set_font("font", "Button", font_bold)
	# accent button variation
	t.set_type_variation("Pri", "Button")
	var pn := sbox(ACCENT, 14); var ph := sbox(ACCENT.lightened(.1), 14); var pp := sbox(ACCENT.darkened(.12), 14)
	for s in [pn, ph, pp]: s.content_margin_left = 16; s.content_margin_right = 16; s.content_margin_top = 8; s.content_margin_bottom = 8
	t.set_stylebox("normal", "Pri", pn); t.set_stylebox("hover", "Pri", ph); t.set_stylebox("pressed", "Pri", pp)
	t.set_color("font_color", "Pri", Color.WHITE); t.set_color("font_hover_color", "Pri", Color.WHITE); t.set_color("font_pressed_color", "Pri", Color.WHITE)
	# selected toggle variation
	t.set_type_variation("Sel", "Button")
	var sn := sbox(ACCENT.lightened(.82), 14, ACCENT); sn.content_margin_left = 12; sn.content_margin_right = 12; sn.content_margin_top = 7; sn.content_margin_bottom = 7
	t.set_stylebox("normal", "Sel", sn); t.set_stylebox("hover", "Sel", sn); t.set_stylebox("pressed", "Sel", sn); t.set_color("font_color", "Sel", ACCENT.darkened(.35))
	# round icon buttons
	t.set_type_variation("Round", "Button")
	for st in ["normal", "hover", "pressed"]:
		var r := sbox(Color(1, 1, 1, .92) if st != "pressed" else ACCENT.lightened(.7), 40, Color(.93, .82, .87)); r.content_margin_left = 6; r.content_margin_right = 6; r.content_margin_top = 4; r.content_margin_bottom = 4
		r.shadow_color = Color(.3, .1, .2, .15); r.shadow_size = 6; r.shadow_offset = Vector2(0, 2)
		t.set_stylebox(st, "Round", r)
	t.set_font_size("font_size", "Round", 24)
	# line edit
	var le := sbox(Color.WHITE, 12, Color(.9, .8, .85)); le.content_margin_left = 10; le.content_margin_right = 10; le.content_margin_top = 6; le.content_margin_bottom = 6
	t.set_stylebox("normal", "LineEdit", le); t.set_stylebox("focus", "LineEdit", sbox(Color.WHITE, 12, ACCENT)); t.set_color("font_color", "LineEdit", INK)
	# sliders
	var track := sbox(Color(.92, .85, .89), 6); track.content_margin_top = 4; track.content_margin_bottom = 4
	var fill := sbox(ACCENT.lightened(.25), 6); fill.content_margin_top = 4; fill.content_margin_bottom = 4
	t.set_stylebox("slider", "HSlider", track); t.set_stylebox("grabber_area", "HSlider", fill); t.set_stylebox("grabber_area_highlight", "HSlider", fill)
	t.set_icon("grabber", "HSlider", _dot(22, ACCENT)); t.set_icon("grabber_highlight", "HSlider", _dot(24, ACCENT.lightened(.15)))
	# progress
	t.set_stylebox("background", "ProgressBar", sbox(Color(.92, .86, .9), 6)); t.set_stylebox("fill", "ProgressBar", sbox(GOOD, 6))
	t.set_constant("separation", "HBoxContainer", 8); t.set_constant("separation", "VBoxContainer", 6)
	t.set_stylebox("panel", "TabContainer", sbox(Color(1, 1, 1, 0), 0))
	# scrollbars
	t.set_stylebox("scroll", "VScrollBar", sbox(Color(0, 0, 0, .04), 4)); t.set_stylebox("grabber", "VScrollBar", sbox(ACCENT.lightened(.5), 4)); t.set_stylebox("grabber_highlight", "VScrollBar", sbox(ACCENT.lightened(.3), 4)); t.set_stylebox("grabber_pressed", "VScrollBar", sbox(ACCENT, 4))
	t.set_stylebox("scroll", "HScrollBar", sbox(Color(0, 0, 0, .04), 4)); t.set_stylebox("grabber", "HScrollBar", sbox(ACCENT.lightened(.5), 4)); t.set_stylebox("grabber_highlight", "HScrollBar", sbox(ACCENT.lightened(.3), 4)); t.set_stylebox("grabber_pressed", "HScrollBar", sbox(ACCENT, 4))
	t.set_type_variation("Title", "Label"); t.set_font("font", "Title", font_title); t.set_font_size("font_size", "Title", 30); t.set_color("font_color", "Title", INK)
	t.set_type_variation("Small", "Label"); t.set_font_size("font_size", "Small", 13); t.set_color("font_color", "Small", SOFT)
	t.set_type_variation("Bold", "Label"); t.set_font("font", "Bold", font_bold)
	t.set_color("default_color", "RichTextLabel", INK); t.set_font("normal_font", "RichTextLabel", font); t.set_font("bold_font", "RichTextLabel", font_bold); t.set_font_size("normal_font_size", "RichTextLabel", 15); t.set_font_size("bold_font_size", "RichTextLabel", 15)
	theme = t
	return t

static func sbox(c: Color, r := 14, border = null, bw := 2) -> StyleBoxFlat:
	var s := StyleBoxFlat.new(); s.bg_color = c; s.set_corner_radius_all(r); s.anti_aliasing = true
	s.content_margin_left = 12; s.content_margin_right = 12; s.content_margin_top = 10; s.content_margin_bottom = 10
	if border != null: s.border_color = border; s.set_border_width_all(bw)
	return s

static func _dot(sz: int, c: Color) -> Texture2D:
	var img := Image.create(sz, sz, false, Image.FORMAT_RGBA8)
	for y in sz:
		for x in sz:
			var d := Vector2(x - sz / 2.0 + .5, y - sz / 2.0 + .5).length()
			var a := clampf(sz / 2.0 - d, 0, 1)
			var inner := clampf(sz / 2.0 - 3 - d, 0, 1)
			img.set_pixel(x, y, Color(c.r, c.g, c.b, a).lerp(Color(1, 1, 1, a), 1.0 - inner))
	return ImageTexture.create_from_image(img)

static func need_col(v: float) -> Color: return GOOD if v > 66 else (MID if v > 33 else BAD)

# ---------- widget helpers ----------
static func btn(text: String, cb: Callable, variation := "") -> Button:
	var b := Button.new(); b.text = text; b.focus_mode = Control.FOCUS_NONE
	if variation != "": b.theme_type_variation = variation
	b.pressed.connect(func(): Sfx.play("click"); cb.call())
	return b
static func lbl(text: String, variation := "", size := 0) -> Label:
	var l := Label.new(); l.text = text
	if variation != "": l.theme_type_variation = variation
	if size: l.add_theme_font_size_override("font_size", size)
	return l
static func rich(bb: String) -> RichTextLabel:
	var r := RichTextLabel.new(); r.bbcode_enabled = true; r.fit_content = true; r.text = bb; r.scroll_active = false; r.mouse_filter = Control.MOUSE_FILTER_PASS; return r
static func bar(v: float, c := Color.TRANSPARENT, h := 10) -> ProgressBar:
	var p := ProgressBar.new(); p.max_value = 100; p.value = v; p.show_percentage = false; p.custom_minimum_size.y = h
	var f := sbox(need_col(v) if c == Color.TRANSPARENT else c, 6); f.content_margin_top = 0; f.content_margin_bottom = 0
	p.add_theme_stylebox_override("fill", f)
	var bg := sbox(Color(.92, .86, .9), 6); bg.content_margin_top = 0; bg.content_margin_bottom = 0; p.add_theme_stylebox_override("background", bg)
	return p
static func hbox(children := [], sep := 8) -> HBoxContainer:
	var h := HBoxContainer.new(); h.add_theme_constant_override("separation", sep)
	for c in children: if c: h.add_child(c)
	return h
static func vbox(children := [], sep := 6) -> VBoxContainer:
	var v := VBoxContainer.new(); v.add_theme_constant_override("separation", sep)
	for c in children: if c: v.add_child(c)
	return v
static func panel(child: Control = null, bg := PANEL, r := 18) -> PanelContainer:
	var p := PanelContainer.new()
	if bg != PANEL: var s := sbox(bg, r); s.shadow_color = Color(.3, .1, .2, .18); s.shadow_size = 10; s.shadow_offset = Vector2(0, 3); p.add_theme_stylebox_override("panel", s)
	if child: p.add_child(child)
	return p
static func chip(text: String, col := Color(.95, .88, .92)) -> PanelContainer:
	var s := sbox(col, 12); s.content_margin_left = 8; s.content_margin_right = 8; s.content_margin_top = 2; s.content_margin_bottom = 2
	var p := PanelContainer.new(); p.add_theme_stylebox_override("panel", s); var l := lbl(text, "", 13); p.add_child(l); return p
static func clear(n: Node) -> void:
	for c in n.get_children(): n.remove_child(c); c.queue_free()
static func scroll(child: Control, h := true, v := true) -> ScrollContainer:
	var s := ScrollContainer.new(); s.horizontal_scroll_mode = ScrollContainer.SCROLL_MODE_AUTO if h else ScrollContainer.SCROLL_MODE_DISABLED
	s.vertical_scroll_mode = ScrollContainer.SCROLL_MODE_AUTO if v else ScrollContainer.SCROLL_MODE_DISABLED
	s.add_child(child); return s
static func tween_in(c: Control, from_scale := .85) -> void:
	c.pivot_offset = c.size / 2; c.scale = Vector2.ONE * from_scale; c.modulate.a = 0
	var tw := c.create_tween().set_parallel(); tw.tween_property(c, "scale", Vector2.ONE, .18).set_trans(Tween.TRANS_BACK).set_ease(Tween.EASE_OUT); tw.tween_property(c, "modulate:a", 1.0, .12)

## Pin a control to a screen corner/edge at a fixed margin; it grows away from that edge as its content changes.
static func pin(c: Control, preset: int, off := Vector2.ZERO) -> void:
	c.set_anchors_preset(preset)
	var ax := c.anchor_left; var ay := c.anchor_top
	c.grow_horizontal = Control.GROW_DIRECTION_BEGIN if ax >= 1.0 else (Control.GROW_DIRECTION_BOTH if ax == .5 else Control.GROW_DIRECTION_END)
	c.grow_vertical = Control.GROW_DIRECTION_BEGIN if ay >= 1.0 else (Control.GROW_DIRECTION_BOTH if ay == .5 else Control.GROW_DIRECTION_END)
	c.offset_left = off.x; c.offset_right = off.x; c.offset_top = off.y; c.offset_bottom = off.y
