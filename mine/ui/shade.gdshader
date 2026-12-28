shader_type canvas_item;

uniform bool portrait;
uniform vec2 center;
uniform vec2 extent;

void fragment() {
	vec2 d = abs(UV - center) / extent;
	float border = smoothstep(1.01, 1.67, max(d.x, d.y));
	float falloff = smoothstep(1.15, 1.95, length(d));
	float fade = portrait ? smoothstep(1.0, 1.2, d.y) : 1.0 - smoothstep(0.16, 0.39, UV.x);
	float top = 1.0 - smoothstep(0.0, 0.135, UV.y);
	float opacity = max(max(fade * 0.96, border * 0.84), max(falloff * 0.77, top * 0.86));
	vec3 base = vec3(0.022, 0.028, 0.042);
	base += vec3(0.033, 0.041, 0.054) * (1.0 - length(UV - vec2(0.15, 0.44)));
	base += vec3(0.093, 0.052, 0.013) * max(0.0, 1.0 - length((UV - vec2(0.18, 0.22)) * 4.0));
	COLOR = vec4(base, opacity);
}
