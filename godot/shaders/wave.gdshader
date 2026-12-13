// Monsoon's wave: a painted swell sweeping from left to right, with a foamy crest and brush streaks in the water.
shader_type canvas_item;

uniform float progress = 0.0;   // 0 .. 1: the front crosses the whole quad
uniform float fade = 0.0;       // 0 .. 1: the water drains away
uniform sampler2D noise_tex : repeat_enable, filter_linear;

void fragment() {
	vec2 uv = UV;
	float front = progress * 1.5 - 0.25;
	float n = texture(noise_tex, vec2(uv.x * 1.4 - TIME * 0.7, uv.y * 1.1)).r;
	float n2 = texture(noise_tex, vec2(uv.x * 2.8 - TIME * 1.5, uv.y * 2.4 + 0.4)).r;
	float rise = smoothstep(front - 0.75, front - 0.06, uv.x);   // taller toward the front
	float crest = 0.62 - 0.42 * rise + 0.06 * sin(uv.x * 9.0 - TIME * 4.0) + (n - 0.5) * 0.22;
	float body = smoothstep(crest - 0.015, crest + 0.03, uv.y);
	float lead = 1.0 - smoothstep(front - 0.04, front + 0.04, uv.x + (n2 - 0.5) * 0.12);
	float tail = smoothstep(front - 1.0, front - 0.55, uv.x);
	float a = body * lead * tail;
	vec3 deep = vec3(0.08, 0.27, 0.6);
	vec3 light = vec3(0.4, 0.78, 1.0);
	vec3 c = mix(light, deep, smoothstep(crest, 1.0, uv.y));
	float foam = (1.0 - smoothstep(0.0, 0.05, abs(uv.y - crest))) * smoothstep(0.35, 0.6, n2);
	c = mix(c, vec3(0.95, 1.0, 1.0), foam);
	c = mix(c, deep * 0.7, smoothstep(0.62, 0.9, n2) * 0.45);
	a *= 1.0 - smoothstep(0.7, 0.98, uv.y + (n - 0.5) * 0.25);   // the bottom breaks up instead of ending in a line
	a *= smoothstep(0.15 + fade, 0.4 + fade, n2 * 0.6 + body * 0.6);
	COLOR = vec4(c, a * 0.95);
}
