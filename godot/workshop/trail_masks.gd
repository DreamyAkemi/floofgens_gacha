extends RefCounted

# Trace foliage in painting coordinates (800x450 and 338x600), independent of screen crop.
# First group is the canopy. Grass contours run along the two banks and around the bag.
const WIDE:=[
	[[347,36,370,0,490,0,463,41,401,32,368,51],
	[531,0,657,0,591,46,581,80,503,73],
	[590,105,642,79,667,97,633,125,604,123],
	[673,124,708,113,717,137,680,141]],
	[[0,238,92,253,99,270,89,323,78,376,0,435],
	[253,371,253,349,302,346,312,319,350,333,381,372,323,378,309,401,289,384],
	[403,316,502,271,543,258,526,289,457,325],
	[496,355,530,320,577,308,549,350,632,341,716,301,800,263,800,397,710,417,640,390],
	[321,430,366,414,386,401,413,420,399,450,353,450]]
]
const TALL:=[
	[[157,21,181,0,244,0,218,26,183,16,167,34],
	[266,0,337,0,337,25,293,39,261,53,242,43],
	[214,76,237,53,278,54,257,78,231,86],
	[286,89,315,84,324,103,309,95,284,100]],
	[[0,246,85,270,139,287,168,308,145,320,46,356,0,389],
	[147,264,271,222,247,252,282,248,316,212,338,210,338,233,272,265,233,289],
	[151,369,225,314,336,259,338,381,268,404,217,396],
	[0,349,41,360,87,427,114,451,101,464,61,456,31,498,0,533],
	[128,512,155,507,176,530,146,555,123,537],
	[202,579,230,560,253,550,338,535,338,600,219,600]]
]
static var masks:={}

static func get_mask(phone: bool) -> Texture2D:
	if masks.has(phone): return masks[phone]
	var size:=Vector2i(338,600) if phone else Vector2i(800,450)
	var img:=Image.create(size.x,size.y,false,Image.FORMAT_RG8)
	var shapes:=TALL if phone else WIDE
	for group in 2:
		for coords in shapes[group]:
			var poly:=PackedVector2Array()
			var bounds:=Rect2(coords[0],coords[1],0,0)
			for i in range(0,coords.size(),2):
				var pt:=Vector2(coords[i],coords[i+1])
				poly.append(pt)
				bounds=bounds.expand(pt)
			for y in range(bounds.position.y,bounds.end.y):
				for x in range(bounds.position.x,bounds.end.x):
					if Geometry2D.is_point_in_polygon(Vector2(x,y),poly):
						img.set_pixel(x,y,Color.RED if group==0 else Color.GREEN)
	# Feather the edges over a few painted pixels.
	img.resize(size.x/6,size.y/6,Image.INTERPOLATE_LANCZOS)
	masks[phone]=ImageTexture.create_from_image(img)
	return masks[phone]

static func paths(phone: bool) -> Array:
	# Each cubic continues from the preceding endpoint. Coordinates are fractions of view.
	if phone:
		return [
			[[0.94,0.27],[0.83,0.33,0.60,0.36,0.56,0.32],[0.52,0.28,0.67,0.30,0.56,0.34],[0.41,0.39,0.34,0.29,0.07,0.34]],
			[[0.98,0.84],[0.81,0.76,0.74,0.89,0.54,0.83],[0.46,0.81,0.41,0.79,0.29,0.80]]]
	return [
		[[0.61,0.65],[0.54,0.74,0.41,0.71,0.43,0.64],[0.45,0.58,0.49,0.68,0.40,0.67],[0.33,0.66,0.29,0.50,0.095,0.55]],
		[[0.63,0.33],[0.57,0.36,0.55,0.45,0.43,0.41],[0.33,0.37,0.31,0.47,0.22,0.46]]]
