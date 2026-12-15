shader_type canvas_item;
uniform float progress;
uniform bool backwards;

float hash(float n) { return fract(sin(n*37.17)*12783.13); }
float grain(float t){
	float n=floor(t);
	return mix(hash(n),hash(n+1.0),smoothstep(0.0,1.0,fract(t)));
}

void fragment(){
	float x=backwards?1.0-UV.x:UV.x;
	float y=UV.y+0.026*sin(4.0*x+UV.y*5.0)+0.085*x;
	float bands=grain(y*16.0)*0.58+grain(y*57.0)*0.29+grain(y*290.0)*0.13;
	float sweep=mix(-0.4,2.85,progress)-x;
	float front=sweep-0.18*bands-0.11*(1.0-UV.y);
	float back=1.48-sweep+0.17*grain(y*34.0)+0.08*UV.y;
	float edge=min(front,back);
	float bristle=grain(y*560.0+0.2*sin(17.0*x));
	float d=edge+0.046*(bristle-0.5);
	float alpha=smoothstep(-0.009,0.008,d);
	float fringe=1.0-smoothstep(0.01,0.13,d+0.055*bands);
	vec3 body=mix(vec3(0.204,0.103,0.062),vec3(0.41,0.216,0.098),bands);
	body+=0.038*bristle;
	vec3 rim=mix(vec3(0.76,0.42,0.155),vec3(1.0,0.89,0.63),bristle);
	COLOR=vec4(mix(body,rim,fringe),alpha);
}
