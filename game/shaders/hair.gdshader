shader_type spatial;
// Hair cards: Kajiya-Kay style two-lobe strand highlights (sharp white primary + softer tinted
// secondary shifted toward the tips), per-strand jitter from the texture, wrapped diffuse for light
// scattering through hair, darker roots. Replaces the single GGX lobe that made hair look plastic.
render_mode cull_disabled, depth_draw_opaque;

uniform sampler2D albedo_tex : source_color, filter_linear_mipmap_anisotropic;
uniform sampler2D normal_tex : hint_normal, filter_linear_mipmap;
uniform sampler2D ao_tex : hint_default_white, filter_linear_mipmap;
uniform bool use_normal = false;
uniform bool use_ao = false;
uniform vec4 color_root : source_color = vec4(0.18, 0.11, 0.07, 1.0);
uniform vec4 color_tip : source_color = vec4(0.25, 0.16, 0.1, 1.0);
uniform float alpha_cut = 0.35;
uniform bool strand_along_v = true;      // hair cards run root->tip along UV v
uniform float spec1_strength : hint_range(0.0, 2.0) = 0.22;
uniform float spec1_exp = 180.0;
uniform float spec1_shift = -0.06;
uniform float spec2_strength : hint_range(0.0, 2.0) = 0.38;
uniform float spec2_exp = 22.0;
uniform float spec2_shift = 0.10;
uniform float jitter = 0.18;             // per-strand highlight shift from the texture
uniform float wrap = 0.45;               // diffuse wrap (light bleeding through hair)
uniform float root_dark = 0.35;          // extra darkening near the scalp

varying vec3 v_strand;
varying float v_jit;
varying float v_spec_mask;
varying vec3 v_base;

void fragment() {
	vec4 t = texture(albedo_tex, UV);
	float lum = clamp(t.r * 1.25, 0.0, 1.6);
	vec3 base = mix(color_root.rgb, color_tip.rgb, smoothstep(0.35, 1.0, lum));
	// darker where the texture is dark (inner layers / roots), slight per-strand value variation
	float depth = smoothstep(0.05, 0.75, lum);
	base *= mix(1.0 - root_dark, 1.0, depth) * (0.62 + 0.5 * lum);
	ALBEDO = base;
	ALPHA = t.a;
	ALPHA_SCISSOR_THRESHOLD = alpha_cut;
	ALPHA_ANTIALIASING_EDGE = 0.3;
	ROUGHNESS = 0.72;                   // ambient reflections stay soft; highlights come from light()
	SPECULAR = 0.25;
	if (use_normal) NORMAL_MAP = texture(normal_tex, UV).rgb;
	float ao = use_ao ? texture(ao_tex, UV).r : 1.0;
	AO = ao * mix(0.55, 1.0, depth);
	AO_LIGHT_AFFECT = 0.25;
	BACKLIGHT = base * 0.45;
	v_strand = normalize(strand_along_v ? BINORMAL : TANGENT);
	v_jit = (t.g - 0.5) * 2.0 * jitter + (fract(UV.x * 61.7) - 0.5) * jitter * 0.6;
	v_spec_mask = depth * ao;
	v_base = base;
}

float strand_spec(vec3 T, vec3 N, vec3 H, float shift, float e) {
	vec3 ts = normalize(T + N * shift);
	float th = dot(ts, H);
	float s = sqrt(max(0.0, 1.0 - th * th));
	return smoothstep(-1.0, 0.0, th) * pow(s, e);
}

void light() {
	float ndl = dot(NORMAL, LIGHT);
	// hair cards are double sided and thin: wrapped, never fully black on the far side
	float diff = clamp((abs(ndl) + wrap) / (1.0 + wrap), 0.0, 1.0);
	DIFFUSE_LIGHT += diff * ATTENUATION * LIGHT_COLOR / PI;
	vec3 H = normalize(LIGHT + VIEW);
	float vis = clamp(ndl * 0.5 + 0.5, 0.0, 1.0) * ATTENUATION * v_spec_mask;
	float s1 = strand_spec(v_strand, NORMAL, H, spec1_shift + v_jit, spec1_exp) * spec1_strength;
	float s2 = strand_spec(v_strand, NORMAL, H, spec2_shift + v_jit, spec2_exp) * spec2_strength;
	vec3 tint = normalize(v_base + vec3(0.02)) * 1.2;
	SPECULAR_LIGHT += (vec3(s1) + s2 * tint) * LIGHT_COLOR * vis;
}
