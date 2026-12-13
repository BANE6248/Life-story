shader_type spatial;
render_mode cull_disabled, depth_draw_opaque, diffuse_burley, specular_schlick_ggx;

uniform sampler2D albedo_tex : source_color, filter_linear_mipmap_anisotropic;
uniform sampler2D normal_tex : hint_normal, filter_linear_mipmap;
uniform sampler2D ao_tex : hint_default_white, filter_linear_mipmap;
uniform sampler2D detail_normal : hint_normal, filter_linear_mipmap, repeat_enable;
uniform bool use_normal = false;
uniform bool use_ao = false;
uniform bool use_alpha = false;
uniform float hue_shift = 0.0;
uniform float sat_mul = 1.0;
uniform float val_mul = 1.0;
uniform vec4 tint : source_color = vec4(1.0);
uniform float tint_amount = 0.0;
uniform float rough = 0.78;
uniform float sheen = 0.25;

vec3 rgb2hsv(vec3 c) {
	vec4 K = vec4(0.0, -1.0 / 3.0, 2.0 / 3.0, -1.0);
	vec4 p = mix(vec4(c.bg, K.wz), vec4(c.gb, K.xy), step(c.b, c.g));
	vec4 q = mix(vec4(p.xyw, c.r), vec4(c.r, p.yzx), step(p.x, c.r));
	float d = q.x - min(q.w, q.y); float e = 1.0e-10;
	return vec3(abs(q.z + (q.w - q.y) / (6.0 * d + e)), d / (q.x + e), q.x);
}
vec3 hsv2rgb(vec3 c) {
	vec4 K = vec4(1.0, 2.0 / 3.0, 1.0 / 3.0, 3.0);
	vec3 p = abs(fract(c.xxx + K.xyz) * 6.0 - K.www);
	return c.z * mix(K.xxx, clamp(p - K.xxx, 0.0, 1.0), c.y);
}

void fragment() {
	vec4 t = texture(albedo_tex, UV);
	vec3 c = t.rgb;
	if (hue_shift != 0.0 || sat_mul != 1.0 || val_mul != 1.0) {
		vec3 h = rgb2hsv(c); h.x = fract(h.x + hue_shift); h.y = clamp(h.y * sat_mul, 0.0, 1.0); h.z = clamp(h.z * val_mul, 0.0, 1.0); c = hsv2rgb(h);
	}
	if (tint_amount > 0.0) {
		float l = dot(c, vec3(0.299, 0.587, 0.114));
		c = mix(c, tint.rgb * (0.35 + l * 1.3), tint_amount);
	}
	ALBEDO = c;
	if (use_alpha) { ALPHA = t.a; ALPHA_SCISSOR_THRESHOLD = 0.4; }
	ROUGHNESS = rough;
	if (use_normal) NORMAL_MAP = texture(normal_tex, UV).rgb;
	if (use_ao) AO = texture(ao_tex, UV).r;
	vec3 v = normalize(VIEW); float fr = pow(1.0 - clamp(dot(NORMAL, v), 0.0, 1.0), 4.0);
	EMISSION = c * fr * sheen * 0.15;
}
