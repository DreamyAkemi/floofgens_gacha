// The browser's burrow mound (battle.css .fcard.burrowed::after): a half-ellipse (border-radius 50% 50% 0 0)
// filled with radial-gradient(ellipse at 50% 100%, #d9b06a 0%, #b88a46 55%, transparent 75%), farthest-corner.
shader_type canvas_item;

void fragment() {
	vec2 p = vec2(UV.x - 0.5, 1.0 - UV.y);
	float shape = 1.0 - smoothstep(0.97, 1.0, length(vec2(p.x / 0.5, p.y)));   // the rounded top
	float d = length(vec2(p.x / 0.7071, p.y / 1.4142));                          // farthest-corner ellipse
	vec3 col = mix(vec3(0.851, 0.69, 0.416), vec3(0.722, 0.541, 0.275), smoothstep(0.0, 0.55, d));
	float a = 1.0 - smoothstep(0.55, 0.75, d);
	COLOR = vec4(col, a * shape);
}
