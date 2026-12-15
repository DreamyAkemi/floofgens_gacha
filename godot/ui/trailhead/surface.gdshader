// Trailhead variant of ui/asc_paint.gdshader with botanical clipping and tinted shadows.
shader_type canvas_item;

uniform vec2 rect_size = vec2(100.0);   // the whole control
uniform float pad = 24.0;
uniform vec4 radii = vec4(20.0);        // top-left, top-right, bottom-right, bottom-left
uniform float rough = 3.0;              // edge displacement, px
uniform float grain = 0.06;             // noise frequency
uniform float seed = 7.0;
uniform vec4 c0 : source_color = vec4(1.0);
uniform vec4 c1 : source_color = vec4(0.85, 0.8, 0.71, 1.0);
uniform vec4 c2 : source_color = vec4(0.73, 0.65, 0.52, 1.0);
uniform float mid = 0.6;                // where c1 sits along the gradient
uniform int mode = 0;                   // 0 radial (center, spread), 1 linear (angle), 2 soft glow (no edge: fades out)
uniform vec2 center = vec2(0.3, 0.2);
uniform vec2 spread = vec2(1.2, 1.4);
uniform float angle = 160.0;
uniform vec4 rim_color : source_color = vec4(0.0);
uniform float rim_width = 0.0;
uniform float shadow_alpha = 0.35;
uniform float shadow_y = 5.0;
uniform float shadow_blur = 10.0;
uniform vec4 highlight : source_color = vec4(1.0, 1.0, 1.0, 0.0);   // a soft light patch top-left (the card's paper)

uniform vec4 shadow_ink : source_color = vec4(0.0,0.0,0.0,1.0);
uniform bool botanical = false;
uniform sampler2D artwork : source_color, filter_linear_mipmap, repeat_disable;
uniform vec4 sprig;
uniform float corner_radius;
varying vec2 local;

void vertex() {
	local = VERTEX;
}

float hash(vec2 p) {
	return fract(sin(dot(p, vec2(127.1, 311.7)) + seed * 13.7) * 43758.5453);
}

float noise(vec2 p) {
	vec2 i = floor(p);
	vec2 f = fract(p);
	vec2 u = f * f * (3.0 - 2.0 * f);
	return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x), u.y);
}

float fbm(vec2 p) {
	return noise(p) * 0.6 + noise(p * 2.1 + 5.3) * 0.3 + noise(p * 4.3 + 9.1) * 0.1;
}

float rounded(vec2 p, vec2 h, vec4 r) {
	float rr = p.x < 0.0 ? (p.y < 0.0 ? r.x : r.w) : (p.y < 0.0 ? r.y : r.z);
	rr = min(rr, min(h.x, h.y));
	vec2 q = abs(p) - h + vec2(rr);
	return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - rr;
}

vec3 ramp(float t) {
	t = clamp(t, 0.0, 1.0);
	return t < mid ? mix(c0.rgb, c1.rgb, t / max(mid, 0.001)) : mix(c1.rgb, c2.rgb, (t - mid) / max(1.0 - mid, 0.001));
}

void fragment() {
	vec4 tint = COLOR; // Preserve inherited fades, hover and disabled states.
	vec2 box = rect_size - vec2(2.0 * pad);
	vec2 p = local - vec2(pad);
	vec2 h = box * 0.5;
	float wobble = (fbm(local * grain) - 0.5) * 2.0 * rough;
	float d = rounded(p - h, h, radii) + wobble;
	// Continue the top edge under the curving leaf, cutting the paper away outside it.
	if (botanical) {
		vec2 q = vec2(box.x-p.x,p.y);
		vec2 bend = max(vec2(corner_radius)-q,vec2(0.0));
		if (all(lessThan(q,vec2(corner_radius)))) d = max(d,length(bend)-corner_radius);
	}
	float t;
	if (mode == 1) {
		float a = radians(angle - 90.0);
		vec2 dir = vec2(cos(a), sin(a));
		float len = abs(box.x * dir.x) + abs(box.y * dir.y);
		t = dot(p - h, dir) / len + 0.5;
	} else {
		t = length((p / box - center) / spread);
	}
	vec3 col = ramp(t);
	if (highlight.a > 0.0) {
		float g = 1.0 - smoothstep(0.0, 0.6, length((p / box - vec2(0.25, 0.15)) / vec2(0.9, 0.7)));
		col = mix(col, highlight.rgb, g * highlight.a);
	}
	if (mode == 2) {   // a soft dark glow behind text (.asc-banner, .asc-party): no edge, it fades out
		float r = length((p - h) / h);
		float a = c0.a * (1.0 - smoothstep(mid, 1.0, r));
		COLOR = vec4(c0.rgb, a);
	} else {
		float inside = 1.0 - smoothstep(-0.8, 0.8, d);
		if (rim_width > 0.0) {
			float rim = 1.0 - smoothstep(-0.8, 0.8, d + rim_width);
			col = mix(rim_color.rgb, col, mix(1.0, rim, rim_color.a));
		}
		float sd = rounded(p - h - vec2(0.0, shadow_y), h, radii) + wobble;
		if (botanical) {
			vec2 q = vec2(box.x-p.x,p.y-shadow_y);
			if (all(lessThan(q,vec2(corner_radius)))) sd = max(sd,length(max(vec2(corner_radius)-q,vec2(0.0)))-corner_radius);
		}
		float shadow = shadow_alpha * (1.0 - smoothstep(-shadow_blur, shadow_blur, sd));
		float a = inside + (1.0 - inside) * shadow;
		if (botanical) {
			vec2 uv = (p-sprig.xy)/sprig.zw;
			if (all(greaterThanEqual(uv,vec2(0.0))) && all(lessThanEqual(uv,vec2(1.0)))) {
				// Paint the sprig into the paper before applying its exact irregular alpha.
				vec4 leaf = texture(artwork,uv,-0.5);
				col = mix(col,leaf.rgb,leaf.a);
			}
		}
		vec3 c = mix(shadow_ink.rgb, col, inside / max(a, 0.001));
		COLOR = vec4(c, a * c0.a);
	}
	COLOR *= tint;
}
