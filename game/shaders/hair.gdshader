shader_type spatial;
render_mode cull_disabled, depth_draw_opaque, diffuse_burley, specular_schlick_ggx;

uniform sampler2D albedo_tex : source_color, filter_linear_mipmap_anisotropic;
uniform sampler2D normal_tex : hint_normal, filter_linear_mipmap;
uniform sampler2D ao_tex : hint_default_white, filter_linear_mipmap;
uniform bool use_normal = false;
uniform bool use_ao = false;
uniform vec4 color_root : source_color = vec4(0.18, 0.11, 0.07, 1.0);
uniform vec4 color_tip : source_color = vec4(0.25, 0.16, 0.1, 1.0);
uniform float alpha_cut = 0.35;
uniform float aniso = 0.65;
uniform float rough = 0.42;

void fragment() {
	vec4 t = texture(albedo_tex, UV);
	float lum = clamp(t.r * 1.25, 0.0, 1.6);
	vec3 base = mix(color_root.rgb, color_tip.rgb, smoothstep(0.35, 1.0, lum));
	ALBEDO = base * (0.55 + 0.6 * lum);
	ALPHA = t.a;
	ALPHA_SCISSOR_THRESHOLD = alpha_cut;
	ALPHA_ANTIALIASING_EDGE = 0.3;
	ROUGHNESS = rough;
	SPECULAR = 0.55;
	ANISOTROPY = aniso;
	ANISOTROPY_FLOW = vec2(0.0, 1.0);
	if (use_normal) NORMAL_MAP = texture(normal_tex, UV).rgb;
	if (use_ao) AO = texture(ao_tex, UV).r;
	BACKLIGHT = base * 0.35;
}
