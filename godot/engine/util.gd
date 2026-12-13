class_name FQU
## Small helpers that make GDScript behave like the browser engine's JavaScript.
##   * Dictionaries and arrays compare by VALUE in GDScript (==, has, find, erase); the engine needs identity
##     (JS ===), so it uses same(), index_of(), includes() and without() from here.
##   * Numbers stay floats, like JS numbers (no integer division by accident); n() prints them the JS way.
##   * JS sort is stable and GDScript's sort_custom is not: sorted() is a stable merge sort.


static func same(a, b) -> bool:
	return is_same(a, b)


static func index_of(arr: Array, x) -> int:
	for i in arr.size():
		if is_same(arr[i], x):
			return i
	return -1


static func includes(arr: Array, x) -> bool:
	return index_of(arr, x) >= 0


## A copy of `arr` without the item `x` (identity).
static func without(arr: Array, x) -> Array:
	var out := []
	for v in arr:
		if not is_same(v, x):
			out.append(v)
	return out


## Unique by identity, first seen first (JS [...new Set(list)]).
static func uniq(arr: Array) -> Array:
	var out := []
	for v in arr:
		if not includes(out, v):
			out.append(v)
	return out


## Unique strings / numbers by value.
static func uniq_values(arr: Array) -> Array:
	var out := []
	for v in arr:
		if not out.has(v):
			out.append(v)
	return out


## Stable sort; `less(a, b)` returns a number like a JS comparator (negative: a first).
static func sorted(arr: Array, cmp: Callable) -> Array:
	var a := arr.duplicate()
	if a.size() < 2:
		return a
	var tmp := a.duplicate()
	_msort(a, tmp, 0, a.size(), cmp)
	return a


static func _msort(a: Array, tmp: Array, lo: int, hi: int, cmp: Callable) -> void:
	if hi - lo < 2:
		return
	var mid := (lo + hi) >> 1
	_msort(a, tmp, lo, mid, cmp)
	_msort(a, tmp, mid, hi, cmp)
	var i := lo
	var j := mid
	var k := lo
	while i < mid and j < hi:
		if float(cmp.call(a[j], a[i])) < 0.0:
			tmp[k] = a[j]
			j += 1
		else:
			tmp[k] = a[i]
			i += 1
		k += 1
	while i < mid:
		tmp[k] = a[i]
		i += 1
		k += 1
	while j < hi:
		tmp[k] = a[j]
		j += 1
		k += 1
	for x in range(lo, hi):
		a[x] = tmp[x]


## JS Math.round: halves go up (also for negatives: -2.5 -> -2).
static func round_js(x: float) -> float:
	return floor(x + 0.5)


## A number as JS prints it in a template string.
static func n(x) -> String:
	if x is int:
		return str(x)
	if x is float:
		if is_inf(x):
			return "Infinity" if x > 0 else "-Infinity"
		if x == floor(x) and abs(x) < 1e21:
			return str(int(x))
		return var_to_str(x)
	return str(x)


## JS truthiness for values read from data (an empty array or object is TRUE in JS, unlike GDScript).
static func truthy(v) -> bool:
	if v == null:
		return false
	if v is bool:
		return v
	if v is int or v is float:
		return v != 0 and not is_nan(float(v))
	if v is String:
		return v != ""
	return true


## A shallow copy of `d` with `extra` on top (JS { ...d, ...extra }).
static func merged(d: Dictionary, extra: Dictionary) -> Dictionary:
	var out := d.duplicate()
	for k in extra:
		out[k] = extra[k]
	return out


## Deep equality for parity tests: numbers compare by value whatever their type; a missing key equals null.
## Godot's JSON parser can be off in a number's last digit, so floats may differ by 1e-12 of their size.
static func deep_eq(a, b) -> bool:
	if (a is int or a is float) and (b is int or b is float):
		var x := float(a)
		var y := float(b)
		return x == y or absf(x - y) <= 1e-12 * maxf(absf(x), absf(y))
	if a is Dictionary and b is Dictionary:
		for k in a:
			if not deep_eq(a[k], b.get(k)):
				return false
		for k in b:
			if not a.has(k) and b[k] != null:
				return false
		return true
	if a is Array and b is Array:
		if a.size() != b.size():
			return false
		for i in a.size():
			if not deep_eq(a[i], b[i]):
				return false
		return true
	if a == null or b == null:
		return a == null and b == null
	if typeof(a) != typeof(b):
		return false
	return a == b
