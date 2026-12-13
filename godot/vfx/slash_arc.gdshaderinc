// Shared geometry for a crescent slash: a spiral arc around `center`, swept from `theta_start` by `sweep` radians
// (decreasing angle: up and over), curling inward by `curl`. u runs along the stroke (0 = where the brush lands),
// v across it (0 = inner edge, 1 = outer edge). The stroke is thin at both ends and fullest past the middle.
uniform vec2 rect_size = vec2(800.0, 900.0);
uniform vec2 center = vec2(400.0, 470.0);
uniform float radius = 240.0;
uniform float curl = 0.3;
uniform float aspect = 1.0;   // > 1: wider than tall
uniform float drift = 0.06;   // the water is flung outward as it breaks up
uniform float width = 90.0;
uniform float theta_start = 2.0;
uniform float sweep = 4.9;
uniform float head = 1.0;    // 0 .. 1: how far the brush has travelled
uniform float erode = 0.0;   // 0 .. 1: the stroke breaks up (tail and edges first)

void arc_coords(vec2 uv, out float u, out float v, out float w, out float rm, out float r) {
	vec2 d = uv * rect_size - center;
	d.x /= aspect;
	r = length(d);
	float a = mod(theta_start - atan(d.y, d.x), 6.2831853);
	u = a / sweep;
	float uc = clamp(u, 0.0, 1.0);
	rm = radius * (1.0 - curl * uc) * (1.0 + drift * erode);
	w = width * pow(max(sin(3.1415927 * pow(uc, 0.72)), 0.0), 0.75) + 1.5;
	v = (r - rm) / w + 0.5;
}

float erosion(float u, float v) {
	return erode * 1.6 - u * 0.45 - (0.5 - abs(v - 0.5)) * 0.25;
}
