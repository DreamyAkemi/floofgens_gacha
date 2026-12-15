shader_type canvas_item;

// UV follows the covered painting, including the tight portrait crop.
uniform float phase;
varying vec4 tint;
void vertex() { tint = COLOR; }

float tuft(vec2 uv, vec2 center, vec2 radius) {
	vec2 d = (uv - center) / radius;
	return 1.0 - smoothstep(0.35, 1.0, dot(d,d));
}

float shaft(float d, float width) {
	return 1.0 - smoothstep(0.0, width, abs(d));
}

void fragment() {
	vec2 uv = UV;
	float t = phase * TAU;
	// Only the leafy ends move. Keep lamp chains, rafters and bookcases still.
	float leaves = tuft(uv,vec2(.15,.077),vec2(.10,.145))
		+ tuft(uv,vec2(.30,.275),vec2(.046,.10))
		+ tuft(uv,vec2(.10,.355),vec2(.083,.135))
		+ tuft(uv,vec2(.67,.314),vec2(.042,.095))
		+ tuft(uv,vec2(.91,.18),vec2(.114,.205));
	if (leaves > 0.0) {
		vec3 base = textureLod(TEXTURE,uv,0.0).rgb;
		float olive = smoothstep(-.075,.035,base.g-base.r) * smoothstep(.025,.16,base.g-base.b);
		float sway = sin(t*3.0+uv.x*27.0+uv.y*8.0) + .36*sin(t*5.0-uv.y*24.0);
		uv += vec2(.0018*sway,.0011*sin(t*3.0+uv.x*21.0))*olive*leaves;
	}
	vec3 art = texture(TEXTURE,uv).rgb;
	float warmth = .5+.5*sin(t+1.1);
	float path = uv.x + uv.y*(.46+.012*sin(t)) + .009*sin(2.0*t);
	float light = shaft(path-.45,.083)*.62 + shaft(path-.535,.023)*.30
		+ shaft(path-.82,.13)*.6 + shaft(path-1.08,.085)
		+ shaft(path-1.16,.025)*.52 + shaft(path-1.23,.075)*.72;
	float air = smoothstep(.12,.43,uv.y)*(1.0-smoothstep(.72,1.08,uv.y));
	float glow = tuft(uv,vec2(.501,.166),vec2(.046,.086));
	float lamp = glow*(.19+.035*sin(6.0*t)+.024*sin(11.0*t));
	vec3 sun = vec3(1.0,.76,.38);
	art += sun*(1.0-art)*(.036*warmth+light*air*(.09+.12*warmth)+lamp);
	COLOR = vec4(art,1.0)*tint;
}
