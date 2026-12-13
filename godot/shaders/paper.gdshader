// Paper grain and a soft vignette over everything, multiplied in, so the whole screen reads as painted on paper.
shader_type canvas_item;
render_mode blend_mul;

uniform sampler2D noise_tex : repeat_enable, filter_linear;
uniform float grain = 0.07;
uniform float vignette = 0.35;

void fragment() {
	vec2 uv = UV;
	float g = texture(noise_tex, uv * vec2(9.0, 5.0)).r * 0.6 + texture(noise_tex, uv * vec2(31.0, 17.0)).r * 0.4;
	float v = smoothstep(0.95, 0.25, length((uv - 0.5) * vec2(1.0, 0.85)));
	vec3 tone = vec3(1.0) - grain * (1.0 - g) * vec3(0.9, 1.0, 1.15);
	tone *= mix(1.0 - vignette, 1.0, v);
	COLOR = vec4(tone, 1.0);
}
