// One painted brush stroke (a slash): drawn along a curve from left to right, tapered at both ends,
// with bristle streaks, darker pooled edges like gouache, then it "dries" and breaks up.
shader_type canvas_item;

uniform float progress = 0.0;   // where the brush has reached (0 .. 1.2)
uniform float dry = 0.0;        // 0 wet .. 1 gone
uniform vec4 col_a : source_color = vec4(0.22, 0.58, 0.95, 1.0);
uniform vec4 col_b : source_color = vec4(0.78, 0.96, 1.0, 1.0);
uniform vec4 edge_col : source_color = vec4(0.07, 0.22, 0.48, 1.0);
uniform float bend = 0.5;
uniform float width = 0.42;
uniform sampler2D noise_tex : repeat_enable, filter_linear;

void fragment() {
	vec2 uv = UV;
	float cy = 0.5 + bend * ((uv.x - 0.5) * (uv.x - 0.5) * 4.0 - 0.5) * 0.5;
	float taper = pow(sin(clamp(uv.x, 0.0, 1.0) * 3.14159), 0.6);
	float w = max(width * 0.5 * taper, 0.0001);
	float ad = abs(uv.y - cy) / w;
	float bristle = texture(noise_tex, vec2(uv.x * 0.45, uv.y * 6.0)).r;
	float rough = texture(noise_tex, uv * 2.3 + vec2(0.37, 0.11)).r;
	float body = 1.0 - smoothstep(0.7, 1.0, ad + (rough - 0.5) * 0.55);
	float head = 1.0 - smoothstep(progress - 0.14, progress, uv.x);
	float a = body * head;
	a *= smoothstep(0.12 + dry * 0.95, 0.3 + dry * 0.95, bristle + (1.0 - ad) * 0.3);
	vec3 c = mix(col_a.rgb, col_b.rgb, smoothstep(0.25, 0.95, bristle * (1.0 - ad * 0.7)));
	c = mix(c, edge_col.rgb, smoothstep(0.5, 0.95, ad) * 0.75);
	COLOR = vec4(c, a);
}
