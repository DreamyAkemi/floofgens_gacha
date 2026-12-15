// Keep fine contours just below native size while retaining filtered mip levels.
shader_type canvas_item;
varying vec4 tint;
void vertex() { tint = COLOR; }
void fragment() { COLOR = texture(TEXTURE, UV, -0.5) * tint; }
