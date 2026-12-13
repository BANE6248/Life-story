shader_type spatial;
// Hair cards. Natural look: darker roots and inner layers from the texture, gentle anisotropic sheen
// along the strands (UV v), soft back-light. The old version used one strong GGX lobe on everything
// and looked plastic; a custom Kajiya-Kay light() was tried and blotched on curly cards.
render_mode cull_disabled, depth_draw_opaque, diffuse_burley, specular_schlick_ggx;

uniform sampler2D albedo_tex : source_color, filter_linear_mipmap_anisotropic;
uniform sampler2D normal_tex : hint_normal, filter_linear_mipmap;
uniform sampler2D ao_tex : hint_default_white, filter_linear_mipmap;
uniform bool use_normal = false;
uniform bool use_ao = false;
uniform vec4 color_root : source_color = vec4(0.18, 0.11, 0.07, 1.0);
uniform vec4 color_tip : source_color = vec4(0.25, 0.16, 0.1, 1.0);
uniform float alpha_cut = 0.35;
uniform float aniso = 0.8;
uniform float rough = 0.6;
uniform float sheen = 0.3;
uniform float root_dark = 0.35;

void fragment() {
	vec4 t = texture(albedo_tex, UV);
	float lum = clamp(t.r * 1.25, 0.0, 1.6);
	vec3 base = mix(color_root.rgb, color_tip.rgb, smoothstep(0.35, 1.0, lum));
	float depth = smoothstep(0.05, 0.75, lum);          // dark texels = inner layers / roots
	base *= mix(1.0 - root_dark, 1.0, depth) * (0.55 + 0.55 * lum);
	ALBEDO = base;
	ALPHA = t.a;
	ALPHA_SCISSOR_THRESHOLD = alpha_cut;
	ALPHA_ANTIALIASING_EDGE = 0.3;
	ROUGHNESS = rough + (1.0 - depth) * 0.25;           // inner strands are duller
	SPECULAR = sheen * depth;
	ANISOTROPY = aniso;
	ANISOTROPY_FLOW = vec2(0.0, 1.0);
	if (use_normal) NORMAL_MAP = texture(normal_tex, UV).rgb;
	float ao = use_ao ? texture(ao_tex, UV).r : 1.0;
	AO = ao * mix(0.6, 1.0, depth);
	AO_LIGHT_AFFECT = 0.2;
	BACKLIGHT = base * 0.4;
}
