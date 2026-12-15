shader_type canvas_item;
uniform float phase;

void fragment(){
	vec4 paint = COLOR;
	float t = fract(phase * 2.0);
	float x = UV.x + (UV.y - 0.5) * 0.19 - (t * 4.4 - 0.25);
	float streak = exp(-48.0*x*x)*0.46 + exp(-1550.0*x*x)*0.68;
	float gilt = smoothstep(0.39,0.86,paint.g) * smoothstep(0.55,0.95,paint.r);
	vec2 paw = (UV-vec2(0.48,0.767))*vec2(1.0,0.49);
	float pulse = pow(0.5+0.5*cos(TAU*(t-0.42)),9.0);
	paint.rgb += vec3(0.35,0.46,0.59) * (gilt*streak + pulse*exp(-dot(paw,paw)*270.0));
	COLOR = paint;
}
