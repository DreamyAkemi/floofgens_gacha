// A portrait that lives: it breathes and sways (more toward the top, like hair and ears), wobbles and flashes when hit,
// and can dissolve away along painted strokes, with a wet coloured edge.
shader_type canvas_item;

uniform float seed = 0.0;
uniform float sway = 0.006;
uniform float breathe = 0.014;
uniform float hit = 0.0;
uniform vec4 hit_color : source_color = vec4(1.0);
uniform float dissolve = 0.0;
uniform vec4 burn_color : source_color = vec4(0.45, 0.8, 1.0, 1.0);
uniform float grey = 0.0;   // a fallen unit: grey and dark
uniform sampler2D noise_tex : repeat_enable, filter_linear;

void fragment() {
	float t = TIME + seed;
	vec2 uv = UV;
	float k = 1.0 - uv.y;
	float b = breathe * (0.5 + 0.5 * sin(t * 1.7));
	uv.y = 1.0 - (1.0 - uv.y) / (1.0 + b);
	uv.x = 0.5 + (uv.x - 0.5) / (1.0 + b * 0.5);
	uv.x += sin(t * 1.13 + uv.y * 2.5) * sway * k * k;
	uv += vec2(sin(uv.y * 16.0 + TIME * 45.0), cos(uv.x * 13.0 + TIME * 38.0)) * 0.012 * hit;
	vec4 c = texture(TEXTURE, uv);
	if (uv.x < 0.0 || uv.x > 1.0 || uv.y < 0.0 || uv.y > 1.0) c.a = 0.0;
	c.rgb = mix(c.rgb, hit_color.rgb, hit * 0.6);
	if (dissolve > 0.0) {
		float n = texture(noise_tex, vec2(UV.x * 0.9, UV.y * 2.2)).r * 0.75 + (1.0 - UV.y) * 0.3;
		float d = dissolve * 1.1;
		float edge = 1.0 - smoothstep(d, d + 0.08, n);
		c.rgb = mix(c.rgb, burn_color.rgb, edge);
		c.a *= smoothstep(d - 0.02, d + 0.01, n);
	}
	float l = dot(c.rgb, vec3(0.299, 0.587, 0.114));
	c.rgb = mix(c.rgb, vec3(l) * 0.62, grey);
	COLOR = c;
}
