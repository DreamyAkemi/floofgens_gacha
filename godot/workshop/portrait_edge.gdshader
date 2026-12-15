// Workshop-only crop. Match asc_paint's edge noise and lower corner radii.
shader_type canvas_item;
uniform vec2 origin;
uniform vec2 card;
uniform float seed;
uniform float grain;
uniform float rough;
uniform float pad;
uniform vec4 radii;
uniform bool mobile;
uniform float lift = 0.0;
varying vec2 local;
void vertex(){
	// Grow from the foot of the portrait. Crop in card space after lifting.
	vec2 foot = vec2(mobile ? card.x*.5 : 58.0, card.y-(mobile ? 25.0 : 1.5));
	VERTEX += (VERTEX + origin - foot) * lift * .043;
	local = VERTEX + origin;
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


void fragment(){
	vec2 p = local; float edge = card.y - (mobile ? 25.0 : 1.5);
	float crop = p.y - edge;
	if (!mobile && p.y > edge - 36.0) {
		vec2 h = card * 0.5;
		vec2 inset = vec2(30.0*smoothstep(12.0,36.0,edge-p.y),0.0);
		crop = rounded(p-h+inset,h,radii) + (fbm((p+vec2(pad))*grain)-0.5)*2.0*rough + 1.5;
	}
	float shadow = texture(TEXTURE,UV-vec2(0.012,0.022)).a * 0.19;
	float a = COLOR.a + shadow*(1.0-COLOR.a);
	COLOR.rgb = mix(vec3(0.26,0.12,0.04),COLOR.rgb,COLOR.a/max(a,0.001));
	COLOR.a = a*(1.0-smoothstep(-0.7,0.7,crop));
}
