// Sample only the painted accents of the approved study. Keep the underlying
// paper, control geometry and type independent of the source image.
shader_type canvas_item;
// Offline bake. Preserve unpremultiplied pixel colours for mipmap generation.
render_mode blend_disabled;
uniform vec4 region;
uniform int pigment;
varying vec4 tint;
void vertex() { tint = COLOR; }
void fragment() {
	vec3 c = texture(TEXTURE,(region.xy + UV*region.zw)*TEXTURE_PIXEL_SIZE).rgb;
	float leaf = smoothstep(0.60,0.77,c.g/max(c.r,0.001)) * (1.0-smoothstep(0.43,0.63,c.b/max(c.g,0.001)));
	float ink = 1.0-smoothstep(0.48,0.79,c.g);
	if (pigment==0) {
		ink=leaf;
		// Exclude the Skins label from the upper corner.
		if (region.x>1000.0 && UV.y>0.82 && UV.x<0.7) ink=0.0;
		if (region.x<100.0 && UV.y>0.78) ink*=1.0-smoothstep(0.0,0.01,UV.x-(0.52-0.47*UV.y));
	}
	if (pigment==1) ink=1.0-smoothstep(0.20,0.56,c.b);
	if (pigment==2) ink=1.0-smoothstep(0.46,0.68,c.g);
	if (pigment==3) {
		ink=max(leaf,1.0-smoothstep(0.45,0.64,c.g));
		if (UV.x>0.535 && UV.y<0.65) ink=0.0;
	}
	COLOR=vec4(c,ink)*tint;
}
