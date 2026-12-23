shader_type spatial;
render_mode unshaded, depth_prepass_alpha;

uniform vec3 hue;
uniform bool metal;
uniform bool diamond;

void fragment() {
	// Mirrored bands mimic light bouncing between internal facets, without a screen copy.
	vec3 n = normalize(NORMAL);
	vec3 ray = refract(-VIEW, n, 0.56);
	float caustic = sin(dot(ray, vec3(19.0, 31.0, 23.0)) + TIME * 0.64) * 0.5 + 0.5;
	float light = abs(dot(n, vec3(-0.48, 0.76, 0.44)));
	float edge = pow(1.0 - abs(dot(n, VIEW)), 3.0);
	float flash = smoothstep(0.81, 1.0, caustic) * light;
	ALBEDO = hue * (0.35 + light * 0.84 + caustic * 0.27) +
		mix(vec3(1.0), vec3(1.0, 0.78, 0.35), float(metal)) * (edge * 0.51 + flash * 0.85);
	ALPHA = diamond ? 0.76 + 0.24 * min(1.0, caustic + edge) : 1.0;
}
