// Monsoon's stroke encodes bristle value, drying order and coverage in R, G and A.
shader_type canvas_item;
uniform float age;
uniform float bend;

void fragment(){
	float u=UV.x;
	float curve=0.5+0.19*sin(6.6*u+age*7.0)+bend*0.095*sin(8.7*u-2.0);
	float pressure=sin(PI*u)*(0.66+0.30*sin(u*7.0-age*5.0));
	float v=(UV.y-curve)/max(0.002,pressure*0.23)+0.5;
	// Average across a pixel where the bristles converge at the tapered ends.
	float dv=min(0.25,0.36*fwidth(v));
	vec4 paint=texture(TEXTURE,vec2(u,clamp(v,0.0,1.0)))*0.4;
	paint+=texture(TEXTURE,vec2(u,clamp(v-dv,0.0,1.0)))*0.3;
	paint+=texture(TEXTURE,vec2(u,clamp(v+dv,0.0,1.0)))*0.3;
	float dry=0.19+0.29*u+0.38*smoothstep(0.52,0.92,age);
	float coverage=paint.a*smoothstep(dry-0.13,dry+0.13,paint.g);
	float inside=1.0-smoothstep(0.36,0.52,abs(v-0.5));
	float mist=0.11*exp(-2.0*abs(v-0.5));
	vec3 tint=mix(vec3(1.0,0.84,0.51),vec3(1.0,1.0,0.91),paint.r);
	float alpha=mist+inside*coverage*(0.21+0.45*paint.r)*smoothstep(0.02,0.23,pressure);
	COLOR=vec4(tint,alpha*smoothstep(0.0,0.24,age)*(1.0-smoothstep(0.69,1.0,age)));
}
