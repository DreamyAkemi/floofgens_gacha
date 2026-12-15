## Run with a GPU from godot/ using -s res://tools/bake_trailhead.gd.
## Render the approved workshop masks once, then store transparent mipmapped
## textures. No screenshot samples or chroma thresholds in production shaders.
extends SceneTree

const PARTS:={
	"canopy":[Vector4(1125,14,381,304),0],
	"sprig":[Vector4(36,811,149,176),0],
	"divider":[Vector4(451,540,633,43),1],
	"rule":[Vector4(609,359,750,15),2],
	"underline":[Vector4(251,350,340,25),1],
	"stroke":[Vector4(216,835,200,65),2],
	"selected":[Vector4(764,828,213,72),3],
	"pointer":[Vector4(876,801,43,47),2],
}

func _initialize():
	bake.call_deferred()

func bake():
	var view:=SubViewport.new()
	view.transparent_bg=true
	root.add_child(view)
	var sprite:=TextureRect.new()
	sprite.expand_mode=TextureRect.EXPAND_IGNORE_SIZE
	sprite.texture=preload("res://workshop/parchment/approved.png")
	sprite.texture_filter=CanvasItem.TEXTURE_FILTER_LINEAR
	var mat:=ShaderMaterial.new()
	mat.shader=preload("res://workshop/parchment/accents.gdshader")
	sprite.material=mat
	view.add_child(sprite)
	for key in PARTS:
		var rect:Vector4=PARTS[key][0]
		var pixels:=Vector2i(rect.z,rect.w)
		view.size=pixels*3
		sprite.size=view.size
		mat.set_shader_parameter("region",rect)
		mat.set_shader_parameter("pigment",PARTS[key][1])
		view.render_target_update_mode=SubViewport.UPDATE_ONCE
		await RenderingServer.frame_post_draw
		var image:=view.get_texture().get_image()
		image.fix_alpha_edges()
		image.resize(pixels.x,pixels.y,Image.INTERPOLATE_LANCZOS)
		image.fix_alpha_edges()
		image.generate_mipmaps()
		var result:=ResourceSaver.save(ImageTexture.create_from_image(image),
			"res://ui/trailhead/"+key+".res",ResourceSaver.FLAG_COMPRESS)
		if result!=OK or image.is_invisible():
			push_error("Trailhead bake failed for "+key)
			quit(1)
			return
		print(key," ",image.get_size()," ",image.get_used_rect())
	quit()
