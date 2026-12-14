shader_type spatial;
// Hair cards. Natural look: darker roots and inner layers from the texture, gentle anisotropic sheen
// along the strands (UV v), soft back-light. The old version used one strong GGX lobe on everything
// and looked plastic; a custom Kajiya-Kay light() was tried and blotched on curly cards.
// 0.1.4: hair read as grey metal with the colour drowned out: dark albedo (texture luminance squared in)
// plus a strong untinted sky reflection. Albedo now keeps the chosen colour (texture only shades it),
// specular is low and rough. (An EMISSION rim term hung the Forward+ shader compile under lavapipe.)
render_mode cull_disabled, depth_draw_opaque, diffuse_lambert_wrap, specular_schlick_ggx;   // (shadows_disabled turned hair black in the 3-light CAS studio on the Mobile renderer)

uniform sampler2D albedo_tex : source_color, filter_linear_mipmap_anisotropic;
uniform sampler2D normal_tex : hint_normal, filter_linear_mipmap;
uniform sampler2D ao_tex : hint_default_white, filter_linear_mipmap;
uniform bool use_normal = false;
uniform bool use_ao = false;
uniform vec4 color_root : source_color = vec4(0.18, 0.11, 0.07, 1.0);
uniform vec4 color_tip : source_color = vec4(0.25, 0.16, 0.1, 1.0);
uniform float alpha_cut = 0.35;
uniform float aniso = 0.45;
uniform float rough = 0.78;
uniform float sheen = 0.09;   // Godot scales grazing env reflection by 50*F0 (F0 = .16*specular^2): keep it low or hair turns to grey metal
uniform float root_dark = 0.3;
uniform float lum_norm = 1.25;   // set per texture: makes the mean strand brightness ~0.62 (dark textures no longer muddy the colour)

void fragment() {
	vec4 t = texture(albedo_tex, UV);
	float lum = clamp(t.r * lum_norm, 0.0, 1.6);
	vec3 base = mix(color_root.rgb, color_tip.rgb, smoothstep(0.35, 1.0, lum));
	float depth = smoothstep(0.05, 0.75, lum);          // dark texels = inner layers / roots
	base *= mix(1.0 - root_dark, 1.0, depth) * (0.9 + 0.3 * lum);
	base = mix(vec3(dot(base, vec3(0.3, 0.59, 0.11))), base, 1.2);   // keep the chosen colour vivid under the bluish sky ambient
	ALBEDO = clamp(base, 0.0, 1.0);
	ALPHA = t.a;
	ALPHA_SCISSOR_THRESHOLD = alpha_cut;
	ALPHA_ANTIALIASING_EDGE = 0.3;
	ROUGHNESS = clamp(rough + (1.0 - depth) * 0.2, 0.0, 1.0);   // inner strands are duller
	SPECULAR = sheen * depth;
	ANISOTROPY = aniso;
	ANISOTROPY_FLOW = vec2(0.0, 1.0);
	if (use_normal) NORMAL_MAP = texture(normal_tex, UV).rgb;
	float ao = use_ao ? texture(ao_tex, UV).r : 1.0;
	AO = ao * mix(0.75, 1.0, depth);
	AO_LIGHT_AFFECT = 0.1;
	BACKLIGHT = base * 0.5;

}
