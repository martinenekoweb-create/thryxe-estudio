class_name ProbabilityManager
extends RefCounted

const CELLS := 49
var weights := PackedFloat32Array([48, 28, 18, 6])
var rng := RandomNumberGenerator.new()

func deal(bombs: int) -> PackedInt32Array:
	assert(bombs > 0 and bombs < CELLS)
	var results := PackedInt32Array()
	results.resize(CELLS)
	for i in CELLS:
		results[i] = Deposit.Kind.BOMB if i < bombs else rng.rand_weighted(weights)
		# Incremental Fisher–Yates: use the same isolated RNG for the entire round.
		var other := rng.randi_range(0, i)
		var swap := results[other]
		results[other] = results[i]
		results[i] = swap
	return results

static func survival(bombs: int, draws: int) -> float:
	var p := 1.0
	for i in draws:
		p *= float(CELLS - bombs - i) / (CELLS - i)
	return p
