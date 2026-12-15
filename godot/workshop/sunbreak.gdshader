shader_type canvas_item;
uniform bool portrait;
uniform float phase;
uniform bool still_paint = false;
uniform bool masked = false;
uniform sampler2D vegetation : filter_linear, repeat_disable;

float beam(float x,float width) {
	return 1.0-smoothstep(0.0,width,abs(x));
}

void fragment(){
	vec2 p=UV;
	float wave=TAU*phase;
	float wind=sin(2.0*wave+19.0*p.x-8.0*p.y)+0.4*sin(5.0*wave+44.0*p.y);
	// Restrict displacement to canopy and the near grassy bank. Keep the skyline stable.
	float canopy=smoothstep(0.43,0.80,p.x)*(1.0-smoothstep(0.03,0.21,p.y));
	float grass=smoothstep(0.53,0.67,p.y)*(1.0-smoothstep(0.68,0.81,p.y));
	grass*=smoothstep(0.31,0.42,p.x)*(1.0-smoothstep(0.44,0.54,p.x));
	vec2 offset=vec2(0.0026*wind,0.0014*cos(3.0*wave+p.x*25.0));
	vec2 drift=offset*(canopy+grass);
	if(masked){
		vec2 mask=texture(vegetation,p).rg;
		float ripple=sin(3.0*wave+34.0*p.x+14.0*p.y)+0.4*sin(7.0*wave+62.0*p.x);
		vec2 sway=vec2(0.0028*ripple,0.0007*cos(3.0*wave+44.0*p.x));
		// Lower-left wildflowers flex less than the grass farther up the bank.
		float flowers=(1.0-smoothstep(0.10,0.15,p.x))*smoothstep(portrait?0.66:0.46,portrait?0.73:0.56,p.y);
		sway*=1.0-0.60*flowers;
		drift=(offset*mask.r+sway*mask.g)*vec2(portrait?1.5:1.0,1.0);
	}
	vec3 base=texture(TEXTURE,still_paint ? p : p+drift).rgb;
	float slope=portrait?0.83:0.54;
	float x=(p.x-0.81+slope*p.y)/(1.0+p.y*0.68);
	x+=0.028*sin(wave)+0.009*sin(3.0*wave+x*24.0);
	float shafts=0.46*beam(x,0.085)+0.26*beam(x+0.089,0.024)+0.18*beam(x-0.09,0.018);
	shafts+=0.21*beam(x+0.16,0.056)+0.13*beam(x+0.21,0.009);
	shafts*= (0.96+0.34*cos(2.0*wave))*(1.0-smoothstep(0.22,0.97,p.y));
	float cloud=sin(8.0*p.x+12.0*p.y+wave+0.52*sin(p.x*16.0-wave));
	float meadow=smoothstep(0.36,0.61,p.y);
	base*=1.0-vec3(0.13,0.105,0.06)*meadow*smoothstep(-0.2,0.95,cloud);
	base+=vec3(0.12,0.088,0.024)*meadow*smoothstep(0.28,1.0,-cloud);
	vec3 sun=vec3(1.0,0.885,0.53);
	COLOR=vec4(mix(base,sun,shafts*0.64)+sun*shafts*0.38,COLOR.a);
}
