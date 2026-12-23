class_name GameManager
extends RefCounted

enum State { SETUP, MINING, REVEALING, LOST, PAID }
const INITIAL_BALANCE := 100000
const STAKES := [100, 500, 1000, 2500, 5000, 10000, 25000]
const BOMBS := [3, 5, 7, 10, 15]
var odds := ProbabilityManager.new()
var rewards := RewardManager.new()
var state := State.SETUP
var balance := INITIAL_BALANCE
var stake := 1000
var bombs := 5
var draws := 0
var history: Array[Dictionary] = []
var _results: PackedInt32Array
var _seen: Dictionary[int, bool] = {}
var _pending := -1

func can_start() -> bool:
	return state in [State.SETUP, State.PAID, State.LOST]

func start(amount: int, danger: int) -> bool:
	if not can_start() or amount not in STAKES or danger not in BOMBS:
		return false
	var funds := INITIAL_BALANCE if balance < STAKES[0] else balance
	if amount > funds:
		return false
	balance = funds - amount
	stake = amount
	bombs = danger
	_results = odds.deal(bombs)
	_seen.clear()
	draws = 0
	state = State.MINING
	return true

func begin_dig(index: int) -> int:
	if state != State.MINING or index < 0 or index >= _results.size() or _seen.has(index):
		return -1
	state = State.REVEALING
	_seen[index] = true
	_pending = _results[index]
	return _pending

func finish_dig() -> void:
	if state != State.REVEALING:
		return
	if _pending == Deposit.Kind.BOMB:
		_settle(false)
	else:
		draws += 1
		state = State.MINING
		if draws == ProbabilityManager.CELLS - bombs or multiplier() >= rewards.limit:
			collect()
	_pending = -1

func multiplier() -> float:
	return rewards.multiplier(bombs, draws)

func prize() -> int:
	return 0 if state == State.LOST else rewards.prize(stake, bombs, draws)

func collect() -> bool:
	if state != State.MINING or draws == 0:
		return false
	_settle(true)
	return true

func _settle(paid: bool) -> void:
	state = State.PAID if paid else State.LOST
	var amount := prize()
	balance += amount
	history.push_front({"stake": stake, "bombs": bombs, "draws": draws, "amount": amount})
	if history.size() > 6:
		history.pop_back()
