// The light around a slash, added on top: a soft band that follows the stroke and dies with it.
shader_type canvas_item;
render_mode blend_premul_alpha;
#include "res://vfx/slash_arc.gdshaderinc"

uniform vec4 glow_color : source_color = vec4(0.3, 0.6, 1.0, 1.0);
uniform float strength = 0.3;
uniform float spread = 1.6;
uniform float cover = 0.0;

void fragment() {
	float u, v, w, rm, r;
	arc_coords(UV, u, v, w, rm, r);
	float band = exp(-pow((r - rm) / (max(w, 10.0) * 0.5 * spread), 2.0));
	float shown = (1.0 - smoothstep(head - 0.12, head + 0.02, u)) * smoothstep(0.0, 0.1, u) * (1.0 - smoothstep(0.88, 1.0, u));
	float alive = 1.0 - smoothstep(-0.2, 0.9, erosion(clamp(u, 0.0, 1.0), 0.5));
	float k = band * shown * alive * strength;
	COLOR = vec4(glow_color.rgb * k, clamp(k * cover, 0.0, 1.0));
}
