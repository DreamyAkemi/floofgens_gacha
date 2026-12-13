# Small seeded random number generator, so a battle can be replayed exactly.
# Gives the very same numbers as the browser version (js/engine/rng.js, mulberry32), so seeded fights match.
class_name FQRng
extends RefCounted

const MASK := 0xFFFFFFFF
var a: int

func _init(seed_value: int = 0) -> void:
	a = seed_value & MASK

# 32-bit multiply, keeping the low 32 bits (JavaScript's Math.imul), without overflowing 64-bit ints.
static func imul(x: int, y: int) -> int:
	x &= MASK; y &= MASK
	return (x * (y & 0xFFFF) + (((x * (y >> 16)) & 0xFFFF) << 16)) & MASK

# A number from 0 (included) to 1 (not included).
func next() -> float:
	a = (a + 0x6D2B79F5) & MASK
	var t := a
	t = imul(t ^ (t >> 15), t | 1)
	t ^= (t + imul(t ^ (t >> 7), t | 61)) & MASK
	return float((t ^ (t >> 14)) & MASK) / 4294967296.0

# Where it is now: FQRng.new(rng.state()) continues the same sequence (used to copy a battle).
func state() -> int:
	return a

func pick(arr: Array):
	return arr[int(floor(next() * arr.size()))]

func shuffle(arr: Array) -> Array:
	for i in range(arr.size() - 1, 0, -1):
		var j := int(floor(next() * (i + 1)))
		var tmp = arr[i]; arr[i] = arr[j]; arr[j] = tmp
	return arr
