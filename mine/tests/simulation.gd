extends SceneTree

const TRIALS := 50000

func _initialize() -> void:
	var game := GameManager.new()
	game.odds.rng.seed = 83461
	assert(not game.collect() and not game.start(123, 5))
	assert(game.start(1000, 5))
	assert(not game.start(1000, 5) and not game.collect())
	assert(game.begin_dig(49) == -1 and game.begin_dig(-1) == -1)
	var safe := game._results.find(Deposit.Kind.GOLD)
	assert(game.begin_dig(safe) == Deposit.Kind.GOLD)
	assert(not game.collect() and game.begin_dig(4) == -1)
	game.finish_dig()
	assert(game.begin_dig(safe) == -1 and game.prize() == 1080)
	assert(game.collect() and game.balance == 100080 and not game.collect())
	var previous := game._results
	assert(game.start(1000, 5) and previous != game._results)
	assert(game.begin_dig(game._results.find(Deposit.Kind.BOMB)) == Deposit.Kind.BOMB)
	game.finish_dig()
	assert(game.state == GameManager.State.LOST and game.balance == 99080 and game.prize() == 0)
	for bombs: int in GameManager.BOMBS:
		assert(game.start(100, bombs))
		for i in 49:
			if game._results[i] == Deposit.Kind.BOMB:
				continue
			var before := game.multiplier()
			game.begin_dig(i)
			game.finish_dig()
			assert(game.multiplier() > before)
			if game.state == GameManager.State.PAID:
				break
		assert(game.state == GameManager.State.PAID and not game.collect())
	assert(game.history.size() == 6)
	_simulate(game.odds, game.rewards)
	print("Simulation passed")
	quit()

func _simulate(odds: ProbabilityManager, rewards: RewardManager) -> void:
	var frequencies := [0, 0, 0, 0, 0]
	var survived := 0
	for trial in TRIALS:
		var results := odds.deal(5)
		assert(results.count(Deposit.Kind.BOMB) == 5)
		for outcome in results:
			frequencies[outcome] += 1
		if results.find(Deposit.Kind.BOMB) >= 5:
			survived += 1
	var p := ProbabilityManager.survival(5, 5)
	var measured := float(survived) / TRIALS
	assert(absf(measured - p) < 0.01)
	for i in 4:
		assert(absf(float(frequencies[i]) / (44 * TRIALS) - odds.weights[i] / 100) < 0.002)
	var multiplier := rewards.multiplier(5, 5)
	print("Rounds: %d; distribution: %s; survival: %.5f vs %.5f; demo return: %.5f vs %.5f" %
		[TRIALS, frequencies, measured, p, measured * multiplier, p * multiplier])
