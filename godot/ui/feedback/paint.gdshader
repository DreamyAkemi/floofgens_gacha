shader_type canvas_item;
uniform sampler2D marks : filter_linear_mipmap, repeat_disable;
uniform vec4 pigment : source_color;
uniform float reveal;
uniform float press;
uniform bool underline;
uniform bool wide;
uniform float icon_end;

float stroke(vec2 p, vec2 rows, float amount){
	vec2 uv=vec2(p.x,mix(rows.x,rows.y,p.y));
	vec4 paint=texture(marks,uv);
	float inside=step(0.0,p.x)*step(p.x,1.0)*step(0.0,p.y)*step(p.y,1.0);
	float edge=p.x+0.038*sin(27.0*p.y)+0.017*sin(62.0*p.y);
	float ink=1.0-smoothstep(-0.09,0.06,edge-mix(-0.16,1.16,amount));
	return inside*ink*paint.a*pow(paint.r,3.0);
}

void fragment(){
	vec2 p=UV;
	float body;
	float dab;
	if(underline){
		vec2 line=vec2((p.x-0.06)/0.88,(p.y-0.73)/0.23);
		body=stroke(line,vec2(0.83,0.994),reveal);
		dab=stroke(vec2(1.0-line.x,line.y),vec2(0.34,0.54),press);
	}else{
		float reach=wide?max(icon_end,0.68):icon_end;
		vec2 main_uv=vec2(p.x/reach,p.y+0.14*(p.x/reach-0.5));
		float fade=1.0-smoothstep(icon_end*0.68,icon_end*1.35,p.x);
		body=stroke(main_uv,vec2(0.0,0.29),reveal)*(0.26+0.74*fade);
		vec2 local=vec2(p.x/icon_end,p.y);
		body=max(body,0.63*stroke(vec2(local.x*1.08,(local.y-0.19+0.24*(local.x-0.5))*1.65),vec2(0.56,0.81),reveal));
		dab=stroke(vec2(1.0-local.x,(local.y-0.27)*1.6),vec2(0.33,0.54),press);
	}
	float border=smoothstep(0.02,0.12,p.y)*smoothstep(0.02,0.12,1.0-p.y);
	vec3 color=mix(pigment.rgb,vec3(1.0,0.78,0.36),0.65*dab);
	COLOR=vec4(color,max(body*0.81,dab)*border*COLOR.a);
}
