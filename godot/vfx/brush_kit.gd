## Placeholder brush textures for the VFX prototypes, painted in code so nothing has to be imported.
## They stand in for hand-painted strokes (to be made later and loaded instead); the shapes follow docs/VFX_STYLE.md:
## brush-shaped edges, bristle streaks that follow the stroke, dry-brush gaps, no blur.
##
## stroke(): a long brush stroke, x along the stroke (0 = where the brush lands, 1 = where it lifts), y across it.
##   R = bristle value (light / dark streaks), G = break-up order (low parts dry out first), A = paint coverage.
## drop(), foam(), sliver(): small painted shapes in the water palette. star(), dot(): white, for additive sparkles.
extends RefCounted

static var _cache := {}

const DEEP := Color("1f3566")
const BODY := Color("2f73b5")
const MID := Color("4f93c8")
const CREST := Color("a9d3e6")
const FOAM := Color("e3f1f2")


static func _cached(key: String, make: Callable) -> Texture2D:
	if not _cache.has(key):
		_cache[key] = ImageTexture.create_from_image(make.call())
	return _cache[key]


static func stroke(seed := 3) -> Texture2D:
	return _cached("stroke%d" % seed, func(): return _stroke(seed))


static func _stroke(seed: int) -> Image:
	var w := 1024
	var h := 64
	var rng := RandomNumberGenerator.new()
	rng.seed = seed
	var img := Image.create(w, h, false, Image.FORMAT_RGBA8)
	# The stroke is a stack of broad bristle bands (2 to 9 rows each), not single-pixel hairs: gouache, not ink.
	var bands := []
	var y0 := 0
	while y0 < h:
		var bh := rng.randi_range(2, 9)
		var mid := (y0 + bh * 0.5) / h
		var ed := minf(mid, 1.0 - mid) * 2.0   # 0 at the edges, 1 in the middle
		var rag := pow(1.0 - ed, 1.6)
		var b := {
			"y1": y0 + bh, "val": rng.randf(),
			"s": 0.01 + rag * 0.35 * rng.randf(), "e": 1.0 - (0.01 + rag * 0.4 * rng.randf()),
			"order": rng.randf_range(0.08, 0.95), "gaps": [],
		}
		if rng.randf() < 0.3:   # dry brush: the band runs out before the lift
			b.e -= rng.randf_range(0.05, 0.3)
		# the crest and the underside break into fingers: long flicks with gaps between them
		var n_gaps := rng.randi_range(2, 6) if ed < 0.35 else (1 if rng.randf() < 0.3 else 0)
		for i in n_gaps:
			var g0 := rng.randf_range(b.s, b.e)
			b.gaps.append(Vector2(g0, g0 + rng.randf_range(0.02, 0.1)))
		bands.append(b)
		y0 += bh
	var ph := [rng.randf() * TAU, rng.randf() * TAU, rng.randf() * TAU]
	for x in w:
		var fx := float(x) / (w - 1)
		# the bands wander a little along the stroke, so their borders follow the form
		var wob := 2.4 * sin(fx * 7.0 + ph[0]) + 1.3 * sin(fx * 23.0 + ph[1])
		for y in h:
			var yy := clampf(y + wob, 0.0, h - 0.01)
			var bi := 0
			while bi < bands.size() - 1 and yy >= bands[bi].y1:
				bi += 1
			var b: Dictionary = bands[bi]
			var top: float = bands[bi - 1].y1 if bi > 0 else 0.0
			var q := absf((yy - top) / maxf(b.y1 - top, 1.0) * 2.0 - 1.0)   # 0 in the band's middle, 1 at its sides
			# ends and gaps are pointed (a brush flick), not cut square: the sides of a band stop sooner
			var tip := 0.06 * q * q
			var a := clampf(minf((fx - b.s - tip) * w * 0.35, (b.e - tip - fx) * w * 0.35), 0.0, 1.0)
			for g in b.gaps:
				var gl: float = (g.y - g.x) * (1.0 - q * q * 0.7)
				var gc: float = (g.x + g.y) * 0.5
				if absf(fx - gc) < gl * 0.5:
					a = 0.0
			var val := clampf(b.val + 0.08 * sin(fx * 11.0 + bi + ph[2]), 0.0, 1.0)
			# break-up order varies smoothly along the band and its sides go first: the pieces left are slivers
			var brk := clampf(b.order + 0.16 * sin(fx * (9.0 + bi % 5 * 3.0) + bi * 1.7) - 0.14 * q, 0.02, 1.0)
			img.set_pixel(x, y, Color(val, brk, 0.0, a))
	return img


## A blob with a slightly irregular edge, lit from above: crest on top, body, a dark underside (hard bands).
static func drop(light := CREST, dark := MID) -> Texture2D:
	return _cached("drop" + light.to_html() + dark.to_html(), func():
		var w := 32
		var h := 64
		var img := Image.create(w, h, false, Image.FORMAT_RGBA8)
		for y in h:
			var fy := float(y) / (h - 1)   # 0 = the tail, 1 = the round head (it leads)
			var half := 0.46 * pow(sin(PI * clampf(fy * 0.85 + 0.08, 0.0, 1.0)), 0.55) * clampf(fy * 1.6, 0.0, 1.0)
			for x in w:
				var fx := (float(x) / (w - 1) - 0.5) * 2.0
				var a := clampf((half - absf(fx) * 0.5) * w * 0.8, 0.0, 1.0)
				img.set_pixel(x, y, Color(light if fx < -0.1 else dark, a))
		return img)


static func foam() -> Texture2D:
	return _cached("foam", func(): return _blob(64, 9, [FOAM, FOAM, FOAM, CREST], false))


static func _blob(size: int, seed: int, tones: Array, highlight: bool) -> Image:
	var rng := RandomNumberGenerator.new()
	rng.seed = seed
	var p := [rng.randf() * TAU, rng.randf() * TAU, rng.randf() * TAU]
	var img := Image.create(size, size, false, Image.FORMAT_RGBA8)
	var c := (size - 1) / 2.0
	for y in size:
		for x in size:
			var d := Vector2(x - c, y - c) / c
			var th := d.angle()
			var rr := 0.82 * (1.0 + 0.08 * sin(3.0 * th + p[0]) + 0.05 * sin(5.0 * th + p[1]) + 0.03 * sin(9.0 * th + p[2]))
			var a := clampf((rr - d.length()) * c, 0.0, 1.0)
			var t := (d.y + 1.0) / 2.0 + 0.06 * sin(d.x * 6.0 + p[0])
			var col: Color = tones[0] if t < 0.36 else tones[1] if t < 0.58 else tones[2] if t < 0.8 else tones[3]
			if highlight and Vector2(d.x + 0.3, d.y + 0.35).length() < 0.2:
				col = FOAM
			img.set_pixel(x, y, Color(col, a))
	return img


## A tapered sliver (pointed at both ends, fuller toward the front), upright so it can align to its velocity.
static func sliver() -> Texture2D:
	return _cached("sliver", func():
		var w := 20
		var h := 96
		var img := Image.create(w, h, false, Image.FORMAT_RGBA8)
		for y in h:
			var fy := float(y) / (h - 1)
			var half := 0.5 * sin(PI * pow(1.0 - fy, 0.7))   # fuller toward the top (the front)
			for x in w:
				var fx := (float(x) / (w - 1) - 0.5) * 2.0
				var a := clampf((half - absf(fx) * 0.5) * w, 0.0, 1.0)
				var col := CREST if fx < -0.2 else MID if fx < 0.35 else DEEP
				img.set_pixel(x, y, Color(col, a))
		return img)


## A four-point twinkle (white, tint it).
static func star() -> Texture2D:
	return _cached("star", func():
		var s := 64
		var img := Image.create(s, s, false, Image.FORMAT_RGBA8)
		var c := (s - 1) / 2.0
		for y in s:
			for x in s:
				var d := Vector2(absf(x - c), absf(y - c)) / c
				var k := sqrt(d.x) + sqrt(d.y)
				var a := clampf((1.0 - k) * 3.0, 0.0, 1.0) + clampf(1.0 - d.length() * 4.0, 0.0, 1.0) * 0.6
				img.set_pixel(x, y, Color(1, 1, 1, clampf(a, 0.0, 1.0)))
		return img)


## A soft, ragged blot of water (white: particles tint it over their life with a colour ramp).
static func droplet() -> Texture2D:
	return _cached("droplet", func():
		var n := 96
		var img := Image.create(n, n, false, Image.FORMAT_RGBA8)
		var fn := FastNoiseLite.new()
		fn.seed = 7
		fn.frequency = 0.09
		for y in n:
			for x in n:
				var d := Vector2(x - n / 2.0, y - n / 2.0).length() / (n / 2.0)
				var r := d + fn.get_noise_2d(x, y) * 0.35
				var a := clampf(1.0 - smoothstep(0.55, 0.85, r), 0.0, 1.0)
				var shade := 0.82 + 0.18 * (1.0 - d)   # a little brighter in the middle, like a lit bead
				img.set_pixel(x, y, Color(shade, shade, shade, a))
		return img)


## Seamless soft noise for water moving inside a stroke.
static func water_noise() -> NoiseTexture2D:
	if not _cache.has("noise"):
		var t := NoiseTexture2D.new()
		t.width = 256
		t.height = 256
		t.seamless = true
		var fn := FastNoiseLite.new()
		fn.frequency = 0.012
		fn.fractal_octaves = 4
		t.noise = fn
		_cache["noise"] = t
	return _cache["noise"]


## A soft round light (white, for additive glows only).
static func dot() -> Texture2D:
	return _cached("dot", func():
		var s := 64
		var img := Image.create(s, s, false, Image.FORMAT_RGBA8)
		var c := (s - 1) / 2.0
		for y in s:
			for x in s:
				var d := Vector2(x - c, y - c).length() / c
				img.set_pixel(x, y, Color(1, 1, 1, pow(clampf(1.0 - d, 0.0, 1.0), 2.0)))
		return img)
