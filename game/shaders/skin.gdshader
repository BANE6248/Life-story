shader_type spatial;
render_mode cull_back, depth_draw_opaque, diffuse_burley, specular_schlick_ggx;

uniform sampler2D albedo_tex : source_color, filter_linear_mipmap_anisotropic, repeat_disable;
uniform sampler2D detail_normal : hint_normal, filter_linear_mipmap, repeat_enable;
uniform sampler2D makeup_mask : hint_default_black, filter_linear_mipmap;
uniform sampler2D hide_mask : hint_default_black, filter_nearest;
uniform vec4 tone : source_color = vec4(0.91, 0.72, 0.59, 1.0);
uniform float tone_amount = 1.0;
uniform float detail_scale = 48.0;
uniform float detail_strength = 0.35;
uniform float roughness_base = 0.52;
uniform vec4 lip_color : source_color = vec4(0.75, 0.35, 0.4, 1.0);
uniform float lip_amount = 0.0;
uniform float lip_gloss = 0.0;
uniform vec4 shadow_color : source_color = vec4(0.5, 0.35, 0.5, 1.0);
uniform float shadow_amount = 0.0;
uniform vec4 blush_color : source_color = vec4(0.95, 0.5, 0.55, 1.0);
uniform float blush_amount = 0.0;
uniform float liner_amount = 0.0;
uniform float freckles = 0.0;
uniform float sss = 0.45;
uniform float stubble = 0.0;
uniform vec4 hair_color : source_color = vec4(0.2, 0.13, 0.08, 1.0);

varying float hidden;

float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }

void vertex() {
	hidden = texture(hide_mask, UV2).r;
}

void fragment() {
	if (hidden > 0.5) discard;
	vec3 tex = texture(albedo_tex, UV).rgb;
	// detail normalised around 0.5 grey: multiply by tone for any skin colour
	vec3 toned = clamp(tex * 2.0 * tone.rgb, 0.0, 1.0);
	vec3 col = mix(tex, toned, tone_amount);
	vec4 mk = texture(makeup_mask, UV);
	// freckles
	if (freckles > 0.0) {
		float f = step(0.93, hash(floor(UV * 900.0))) * mk.b * 1.3;
		col = mix(col, col * vec3(0.72, 0.55, 0.45), clamp(f * freckles, 0.0, 0.8));
	}
	// stubble (uses blush/lips-free lower face via mask alpha channel unused)
	col = mix(col, mix(col, lip_color.rgb, 0.85), mk.r * lip_amount);
	col = mix(col, shadow_color.rgb * mix(vec3(1.0), col * 1.4, 0.3), mk.g * shadow_amount * 0.85);
	col = mix(col, col * blush_color.rgb * 1.25, mk.b * blush_amount * 0.55);
	col = mix(col, vec3(0.03, 0.02, 0.025), mk.a * liner_amount);
	ALBEDO = col;
	float r = roughness_base - mk.r * lip_gloss * 0.42;
	ROUGHNESS = r;
	SPECULAR = 0.42 + mk.r * lip_gloss * 0.3;
	vec3 dn = texture(detail_normal, UV * detail_scale).rgb;
	NORMAL_MAP = mix(vec3(0.5, 0.5, 1.0), dn, detail_strength);
	SSS_STRENGTH = sss;
	BACKLIGHT = vec3(0.35, 0.12, 0.08) * sss;
}
