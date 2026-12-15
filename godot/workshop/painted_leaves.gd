## Small asymmetric silhouettes with broken directional pigment and a folded edge.
extends RefCounted

static var cached: Array[Texture2D]=[]

static func palette() -> Array[Texture2D]:
	if cached.is_empty():
		var colors:=[
			["aa4a1e","ef972a","ffdc65","fff1b1"],
			["44603b","829836","c4c946","f3eb81"],
			["c46754","efab8f","ffe0bc","fff7dc"],
			["915027","cd7026","f8b142","ffe684"],
			["be5a56","ec8b79","ffbe9f","ffedcc"]]
		for i in colors.size():
			cached.append(_dab(i,colors[i]))
	return cached

static func _dab(index: int,tones: Array) -> Texture2D:
	var img:=Image.create(48,88,false,Image.FORMAT_RGBA8)
	var petal:=index in [2,4]
	var ink:=FastNoiseLite.new()
	ink.seed=521+index
	ink.frequency=0.29
	for y in 88:
		var v:=(y+0.5)/88.0
		var center:=0.18*sin(v*PI*1.6+index)
		var width:=pow(sin(v*PI),0.52 if petal else 0.94)*(0.61+0.28*v)
		for x in 48:
			var u:=((x+0.5)/24.0-1.0-center)/width
			var grain:=ink.get_noise_2d(u*21+v*6,y*0.26)
			var edge:=absf(u)+0.13*grain
			if petal: edge+=smoothstep(0.82,1.0,v)*(1.0-smoothstep(0.0,0.44,absf(u)))*1.3
			if edge>=1.04: continue
			var fold:=u+0.28*sin(v*4+index)+0.14*grain
			var pigment:=0.27+0.40*smoothstep(-0.09,0.08,-fold)+0.26*grain
			pigment+=0.24*(1-smoothstep(0,0.105,absf(fold)))+0.12*v
			pigment-=0.26*smoothstep(0.71,1.0,edge)
			var band:=clampf(pigment*3,0,2.999)
			var c:=Color(tones[int(band)]).lerp(Color(tones[int(band)+1]),smoothstep(0.15,0.85,fmod(band,1)))
			c.a=1-smoothstep(0.87,1.04,edge)
			img.set_pixel(x,y,c)
	img.fix_alpha_edges()
	img.generate_mipmaps()
	return ImageTexture.create_from_image(img)
