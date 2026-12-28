shader_type spatial;
render_mode ambient_light_disabled;

uniform sampler2D rock : filter_linear_mipmap, repeat_disable;
uniform sampler2D fracture : filter_linear_mipmap, repeat_disable;
uniform vec2 atlas;
uniform vec3 tint = vec3(0.7);
uniform bool wall = false;
uniform float focus = 0.0;
uniform float damage = 0.0;
varying vec3 world;
varying vec3 local;
varying float occlusion;

void vertex() {
	world = (MODEL_MATRIX * vec4(VERTEX, 1.0)).xyz;
	local = VERTEX;
}

float pool(vec2 dist, float radius) {
	return 1.0 / (1.0 + dot(dist, dist) / (radius * radius));
}

void fragment() {
	vec2 uv = wall ? fract(UV * 0.31) : (atlas + clamp(UV + 0.5, vec2(0.01), vec2(0.99))) * 0.25;
	vec3 grain = texture(rock, uv).rgb;
	NORMAL_MAP = vec3(grain.gb, 1.0);
	float erosion = 0.28 + 0.55 * fract(atlas.x * 0.36 + atlas.y * 0.68);
	NORMAL_MAP_DEPTH = wall ? 1.45 : erosion;
	float rim = max(abs(local.x), abs(local.z));
	float wear = smoothstep(0.405, 0.48, rim + 0.077 * (grain.r - 0.5));
	vec2 p = world.xz;
	vec2 d = abs(p);
	float edge = max(d.x, d.y);
	float depth = wall ? smoothstep(-0.55, 0.35, world.y) : smoothstep(-0.42, 0.025, local.y);
	occlusion = wall ? (0.17 + 0.83 * depth) * (1.0 - smoothstep(3.7, 6.4, edge))
		: (0.18 + 0.82 * depth) * (1.0 - 0.24 * smoothstep(0.42, 0.49, rim));
	float warmth = pool(d - vec2(4.11, 2.24), 0.72);
	float cold = pool(p - vec2(-3.95, 0.23), 0.83) + pool(p - vec2(4.08, -0.43), 0.8)
		+ pool(p - vec2(1.95, 3.92), 0.66) + pool(p - vec2(-1.82, -3.9), 0.75);
	vec3 flame = vec3(2.7, 1.12, 0.23) * warmth * (0.96 + 0.04 * sin(TIME * 6.0 + p.x));
	vec3 ice = vec3(0.035, 0.68, 1.26) * cold;
	float glitter = pow(grain.r, 5.0);
	float pigment = wall ? grain.r : mix(smoothstep(0.05, 0.48, grain.r) * 0.49, grain.r, erosion);
	vec3 stone = vec3(pigment) * tint * COLOR.rgb;
	if (!wall) {
		stone += wear * vec3(0.18, 0.16, 0.127);
		stone *= 0.77 + 0.21 * pool(p, 2.5);
		if (damage > 0.0) {
			float cut = texture(fracture, local.xz + 0.5).r *
				(1.0 - smoothstep(damage - 0.11, damage, length(local.xz)));
			stone *= 1.0 - cut;
			EMISSION += vec3(1.0, 0.46, 0.095) * cut * 0.6;
		}
		EMISSION += focus * vec3(1.0, 0.59, 0.17) * (0.13 + 0.94 * wear);
	}
	ALBEDO = stone;
	ROUGHNESS = clamp(0.85 - grain.r * 0.56, 0.23, 0.85);
	EMISSION += (stone + glitter * 0.28) * occlusion *
		(vec3(0.21, 0.26, 0.37) + ice + flame + vec3(0.18, 0.21, 0.27) * pool(p, 2.2));
}

void light() {
	float diffuse = max(0.0, dot(NORMAL, LIGHT));
	float sheen = pow(max(0.0, dot(NORMAL, normalize(VIEW + LIGHT))), 28.0);
	vec3 light = LIGHT_COLOR * ATTENUATION * occlusion / PI;
	DIFFUSE_LIGHT += light * diffuse * 0.67;
	SPECULAR_LIGHT += light * sheen * (1.0 - ROUGHNESS) * 0.3;
}
