shader_type canvas_item;
varying vec4 tint;
void vertex() { tint = COLOR; }
void fragment() { COLOR = vec4(tint.rgb, tint.a * texture(TEXTURE, UV, -0.5).a); }
