// Small colour tweaks for painted UI art: turn it grey (a disabled button, a fallen unit), shift its hue
// (the green HP bar painted red for enemies, blue for a Shield) and darken it.
shader_type canvas_item;

uniform float grey : hint_range(0.0, 1.0) = 0.0;
uniform float hue : hint_range(-1.0, 1.0) = 0.0;   // turns of the colour wheel
uniform float saturation = 1.0;
uniform float brightness = 1.0;
uniform vec4 tint : source_color = vec4(1.0);   // a dye laid on after greying

vec3 hue_shift(vec3 c, float turns) {
	// rotate around the grey axis (YIQ)
	float a = turns * 6.2831853;
	mat3 to_yiq = mat3(vec3(0.299, 0.596, 0.211), vec3(0.587, -0.274, -0.523), vec3(0.114, -0.322, 0.312));
	mat3 to_rgb = mat3(vec3(1.0, 1.0, 1.0), vec3(0.956, -0.272, -1.106), vec3(0.621, -0.647, 1.703));
	vec3 yiq = to_yiq * c;
	float cs = cos(a), sn = sin(a);
	yiq.yz = vec2(yiq.y * cs - yiq.z * sn, yiq.y * sn + yiq.z * cs);
	return to_rgb * yiq;
}

void fragment() {
	vec4 c = COLOR;   // already the texture times the modulate
	if (hue != 0.0) c.rgb = hue_shift(c.rgb, hue);
	float l = dot(c.rgb, vec3(0.299, 0.587, 0.114));
	c.rgb = mix(vec3(l), c.rgb, saturation);
	c.rgb = mix(c.rgb, vec3(l), grey);
	c.rgb *= brightness * tint.rgb;
	COLOR = c;
}
