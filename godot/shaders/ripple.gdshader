// A ring of distortion spreading over the whole screen (the splash pushing the air and the paint).
shader_type canvas_item;

uniform sampler2D screen_tex : hint_screen_texture, filter_linear;
uniform vec2 center = vec2(0.5);
uniform float radius = 0.0;
uniform float strength = 0.0;
uniform float aspect = 1.7778;

void fragment() {
	vec2 uv = SCREEN_UV;
	vec2 d = uv - center;
	d.x *= aspect;
	float dist = length(d);
	float ring = exp(-pow((dist - radius) * 22.0, 2.0));
	vec2 dir = dist > 0.0001 ? d / dist : vec2(0.0);
	dir.x /= aspect;
	vec3 c = texture(screen_tex, uv - dir * ring * strength).rgb;
	c += ring * strength * 2.5 * vec3(0.55, 0.85, 1.0);
	COLOR = vec4(c, 1.0);
}
