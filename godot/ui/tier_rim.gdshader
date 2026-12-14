// A rounded box with a rim (.ei-card, .ee-chip): the rim in one colour, or the Prismatic rainbow
// (linear-gradient(135deg, #ff9be4, #7ccfff, #a8f08a, #b07cff)), around a paper fill that darkens downward.
shader_type canvas_item;

uniform vec2 box_size = vec2(100.0);
uniform float radius = 12.0;
uniform float rim_width = 3.0;
uniform vec4 rim_color : source_color = vec4(1.0);
uniform bool rainbow = false;
uniform vec4 fill_top : source_color = vec4(1.0, 0.973, 0.902, 1.0);
uniform vec4 fill_bottom : source_color = vec4(0.945, 0.878, 0.741, 1.0);

varying vec2 local;

void vertex() {
	local = VERTEX;
}

float rounded_box(vec2 p, vec2 h, float r) {
	vec2 q = abs(p) - h + vec2(r);
	return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}

vec3 bow(float t) {
	vec3 a = vec3(1.0, 0.608, 0.894);
	vec3 b = vec3(0.486, 0.812, 1.0);
	vec3 c = vec3(0.659, 0.941, 0.541);
	vec3 d = vec3(0.690, 0.486, 1.0);
	if (t < 0.3333) return mix(a, b, t * 3.0);
	if (t < 0.6667) return mix(b, c, (t - 0.3333) * 3.0);
	return mix(c, d, (t - 0.6667) * 3.0);
}

void fragment() {
	vec2 h = box_size * 0.5;
	float d = rounded_box(local - h, h, radius);
	float outer = 1.0 - smoothstep(-0.75, 0.75, d);
	float inner = 1.0 - smoothstep(-0.75, 0.75, d + rim_width);
	vec4 fill = mix(fill_top, fill_bottom, clamp(local.y / box_size.y, 0.0, 1.0));
	vec3 rim = rainbow ? bow(clamp((local.x / box_size.x + local.y / box_size.y) * 0.5, 0.0, 1.0)) : rim_color.rgb;
	COLOR = vec4(mix(rim, fill.rgb, inner), outer * mix(rim_color.a, fill.a, inner));
}
