shader_type spatial;
// Ground outside/around the lot: grass sampled at two scales to hide tiling, with large-scale
// lush/dry variation so it doesn't read as one flat colour. (Base for the blended ground surfaces
// in docs/expansion_plan.md: dirt paths, gravel, sand and worn patches can be added as more layers.)
render_mode diffuse_burley, specular_schlick_ggx;

uniform sampler2D grass_tex : source_color, filter_linear_mipmap_anisotropic, repeat_enable;
uniform sampler2D grass_nor : hint_normal, filter_linear_mipmap_anisotropic, repeat_enable;
uniform sampler2D grass_arm : hint_default_white, filter_linear_mipmap_anisotropic, repeat_enable;
uniform float scale_near = 0.35;
uniform float scale_far = 0.09;
uniform vec3 lush : source_color = vec3(0.70, 0.93, 0.52);
uniform vec3 dry : source_color = vec3(0.86, 0.90, 0.56);
uniform float variation = 0.6;

varying vec3 wpos;

float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float vnoise(vec2 p) {
	vec2 i = floor(p), f = fract(p); vec2 u = f * f * (3.0 - 2.0 * f);
	return mix(mix(hash(i), hash(i + vec2(1, 0)), u.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), u.x), u.y);
}

void vertex() { wpos = (MODEL_MATRIX * vec4(VERTEX, 1.0)).xyz; }

void fragment() {
	vec2 p = wpos.xz;
	vec2 uv1 = p * scale_near;
	vec2 uv2 = p * scale_far + vec2(0.37, 0.61);
	float n = vnoise(p * 0.045) * 0.65 + vnoise(p * 0.17) * 0.35;      // large patches + medium breakup
	vec3 a = texture(grass_tex, uv1).rgb;
	vec3 b = texture(grass_tex, uv2).rgb;
	vec3 col = mix(a, b, smoothstep(0.35, 0.65, vnoise(p * 0.11)) * 0.5);
	col *= mix(lush, dry, smoothstep(0.3, 0.8, n) * variation);
	ALBEDO = col;
	vec3 arm = texture(grass_arm, uv1).rgb;
	AO = arm.r; AO_LIGHT_AFFECT = 0.3;
	ROUGHNESS = clamp(arm.g + 0.1, 0.0, 1.0);
	NORMAL_MAP = texture(grass_nor, uv1).rgb;
	NORMAL_MAP_DEPTH = 0.8;
}
