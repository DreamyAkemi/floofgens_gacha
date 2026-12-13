// Slanted rain streaks for Monsoon, plus a cold wash over the scene.
shader_type canvas_item;

uniform float amount = 0.0;

float hash(float n) { return fract(sin(n * 12.9898) * 43758.5453); }

void fragment() {
	vec2 uv = UV;
	uv.x += uv.y * 0.22;
	float a = 0.0;
	for (int layer = 0; layer < 2; layer++) {
		float cols = layer == 0 ? 70.0 : 130.0;
		float col = floor(uv.x * cols);
		float r = hash(col + float(layer) * 31.0);
		float y = fract(uv.y * (layer == 0 ? 1.3 : 2.1) + TIME * (1.4 + r) * (layer == 0 ? 1.0 : 1.6) + r);
		float streak = smoothstep(0.0, 0.012, y) * (1.0 - smoothstep(0.012, 0.1, y));
		float line = 1.0 - smoothstep(0.0, 0.18, abs(fract(uv.x * cols) - 0.5));
		a += streak * line * step(0.35, r) * (layer == 0 ? 0.7 : 0.4);
	}
	vec3 wash = vec3(0.12, 0.2, 0.34);
	COLOR = vec4(mix(wash, vec3(0.8, 0.92, 1.0), clamp(a, 0.0, 1.0)), clamp(0.38 * amount + a * amount * 0.6, 0.0, 1.0));
}
