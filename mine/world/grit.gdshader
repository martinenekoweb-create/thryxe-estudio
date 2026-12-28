shader_type spatial;
render_mode unshaded, blend_add, cull_disabled, depth_draw_never;

uniform sampler2D mask_tex;
uniform bool floating;
uniform float age;
varying float opacity;

void vertex() {
	float t = floating ? fract(TIME * 0.2 + COLOR.r) : age;
	float angle = COLOR.g * 6.2831853;
	vec3 direction = vec3(cos(angle), 0.0, sin(angle));
	if (floating) {
		VERTEX += direction * t * 0.52 + vec3(0.0, t, 0.0);
	} else {
		VERTEX += direction * t * (0.26 + 0.83 * COLOR.r);
		VERTEX.y += t * (0.38 + COLOR.b * 0.72) - 0.48 * t * t;
	}
	opacity = floating ? sin(t * 3.1415926) : 0.54 * (1.0 - t);
}

void fragment() {
	ALBEDO = vec3(1.0, 0.77, 0.47);
	ALPHA = texture(mask_tex, UV).r * opacity;
}
