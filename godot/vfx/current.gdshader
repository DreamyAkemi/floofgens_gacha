// The painted body of a slash: a brush stroke texture laid along the arc, in five water tones.
// soft = 0: hard painted bands with brush-shaped borders (Hybrid); soft = 1: smooth, translucent (Luminous).
shader_type canvas_item;
#include "res://vfx/slash_arc.gdshaderinc"

uniform sampler2D stroke_tex : filter_linear, repeat_disable;
uniform vec4 c_deep : source_color = vec4(0.12, 0.21, 0.4, 1.0);
uniform vec4 c_body : source_color = vec4(0.18, 0.45, 0.71, 1.0);
uniform vec4 c_mid : source_color = vec4(0.31, 0.58, 0.78, 1.0);
uniform vec4 c_crest : source_color = vec4(0.66, 0.83, 0.9, 1.0);
uniform vec4 c_foam : source_color = vec4(0.89, 0.95, 0.95, 1.0);
uniform float opacity = 1.0;     // body opacity; the light parts stay solid
uniform float soft = 0.0;
uniform float edge_line = 0.0;   // a bright inner rim (Luminous)
uniform float tone_shift = 0.0;  // lighter (-) or darker (+) overall, per layer
uniform sampler2D noise_tex : repeat_enable, filter_linear;
uniform float flow = 0.0;        // 0: still paint; 1: water streams along the stroke and glints

void fragment() {
	float u, v, w, rm, r;
	arc_coords(UV, u, v, w, rm, r);
	if (u > 1.0 || v < 0.0 || v > 1.0) {
		COLOR = vec4(0.0);
	} else {
		// Separate currents as the sheet of water thins.
        float split = smoothstep(0.0, 0.62, erode);
        float lane = texture(noise_tex, vec2(u*3.1-erode*0.85, radius*0.013+v*0.68)).r;
        float rip = texture(noise_tex, vec2(u*7.0-erode*1.9, v*2.7+radius)).r;
        v += split*((lane-0.5)*0.28 + (rip-0.5)*0.06);
        vec4 st = texture(stroke_tex, vec2(u, v));
		float front = head + (st.g - 0.5) * 0.05;
		float tide = erosion(u,v) + split*(0.105 + (lane-0.5)*1.6 + (rip-0.5)*0.42);
        float wet = mix(st.g,0.64,split*0.40)-tide;
        float a = st.a * step(u, front) * smoothstep(-0.035,0.025,wet);
		// water streaming along the stroke: soft noise sliding the way the wave travels
		float n1 = texture(noise_tex, vec2(u * 3.0 - TIME * 0.9, v * 0.8)).r;
		float n2 = texture(noise_tex, vec2(u * 2.2 - TIME * 1.1, v * 5.0 + 0.37)).r;   // stretched along the stroke
		float t = v + (st.r - 0.5) * mix(0.5, 0.3, flow) + (n1 - 0.5) * 0.35 * flow + tone_shift;
		vec3 hard = t < 0.16 ? c_foam.rgb : t < 0.34 ? c_crest.rgb : t < 0.58 ? c_mid.rgb : t < 0.8 ? c_body.rgb : c_deep.rgb;
		vec3 smooth_c = mix(c_foam.rgb, c_crest.rgb, smoothstep(0.0, 0.25, t));
		smooth_c = mix(smooth_c, c_mid.rgb, smoothstep(0.2, 0.5, t));
		smooth_c = mix(smooth_c, c_body.rgb, smoothstep(0.45, 0.75, t));
		smooth_c = mix(smooth_c, c_deep.rgb, smoothstep(0.7, 1.05, t));
		vec3 col = mix(hard, smooth_c, soft);
		// glints: thin bright streaks riding the flow, mostly on the lit half
		float glint = smoothstep(0.06, 0.01, abs(n2 - 0.56)) * (1.0 - smoothstep(0.2, 0.55, v)) * flow;
		col = mix(col, c_foam.rgb, glint * 0.8);
		float lead = smoothstep(front - 0.07, front - 0.005, u);   // the travelling front foams
		col = mix(col, c_foam.rgb, lead * 0.85 * step(0.3, st.r));
		col += edge_line * (1.0 - smoothstep(0.0, 0.16, v)) * c_foam.rgb;
		float op = mix(opacity, 1.0, 1.0 - smoothstep(0.0, 0.35, t));
		float froth = (1.0-smoothstep(0.015,0.14,wet))*split;
        col = mix(col,c_crest.rgb, froth*0.52);
        COLOR = vec4(col, a * op);
	}
}

