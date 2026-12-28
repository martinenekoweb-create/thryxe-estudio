class_name RewardManager
extends RefCounted

var return_factor := 0.97
var limit := 10000.0

func multiplier(bombs: int, draws: int) -> float:
	if draws == 0:
		return 1.0
	var fair := 1.0 / ProbabilityManager.survival(bombs, draws)
	return minf(limit, floorf(100 * return_factor * fair) / 100.0)

func prize(stake: int, bombs: int, draws: int) -> int:
	return roundi(stake * multiplier(bombs, draws)) if draws > 0 else 0
