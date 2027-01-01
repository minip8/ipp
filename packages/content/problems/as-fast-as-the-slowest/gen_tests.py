"""Regenerates tests.json deterministically from the Python reference solution, cross-checked
against buying one machine at a time for the slowest station, and on tiny cases against every possible purchase."""
import heapq, json, random, importlib.util, pathlib

here = pathlib.Path(__file__).parent
spec = importlib.util.spec_from_file_location("solution", here / "solution.py")
mod = importlib.util.module_from_spec(spec); spec.loader.exec_module(mod)

def one_by_one(speed, price, budget):
    heap = [(s, i) for i, s in enumerate(speed)]
    heapq.heapify(heap)
    for _ in range(budget + 1):
        now, i = heap[0]
        if price[i] > budget: return now
        budget -= price[i]
        heapq.heapreplace(heap, (now + speed[i], i))
    assert False


def every_purchase(speed, price, budget):
    if not speed: return float("inf")
    return max(min(speed[0] * (k + 1), every_purchase(speed[1:], price[1:], budget - k * price[0])) for k in range(budget // price[0] + 1))


def case(id, hidden, speed, price, budget, explanation=None):
    assert 1 <= len(speed) == len(price) <= 3 * 10**4 and 0 <= budget <= 10**9
    assert all(1 <= s <= 10**7 for s in speed) and all(1 <= p <= 200 for p in price)
    got = mod.Solution().bestSpeed(list(speed), list(price), budget)
    if budget // min(price) <= 50000: assert got == one_by_one(speed, price, budget), id
    if len(speed) <= 3 and budget <= 20: assert got == every_purchase(speed, price, budget), id
    t = {"id": id, "hidden": hidden, "ctorArgs": [], "calls": [{"method": "bestSpeed", "args": [speed, price, budget]}], "expected": [got]}
    if explanation: t["explanation"] = explanation
    return t


def rand(rng, n, fast, dear, budget):
    return [rng.randint(1, fast) for _ in range(n)], [rng.randint(1, dear) for _ in range(n)], budget


rng = random.Random(23)
for _ in range(1500):
    case("fuzz", True, *rand(rng, rng.randint(1, 3), rng.choice([4, 12]), rng.choice([3, 9]), rng.randint(0, 20)))
    case("fuzz", True, *rand(rng, rng.randint(1, 9), rng.choice([5, 40, 10**7]), rng.choice([3, 30, 200]), rng.randint(0, 400)))

tests = [
    case("s1", False, [4, 7, 3], [6, 9, 2], 20, "With 2, 2 and 3 machines the stations handle 8, 14 and 9. The four new machines cost 6 + 9 + 2 + 2 = 19."),
    case("s2", False, [5, 20, 6], [10, 1, 10], 9, "Only machines for station 1 are affordable, and that is not the slowest station. The factory stays at 5."),
    case("s3", False, [10], [3], 10, "Three more machines cost 9, and four machines handle 40."),
    case("h-no-budget", True, [9, 4, 4, 30], [1, 1, 1, 1], 0),
    case("h-exact-budget", True, [2, 3, 4], [5, 7, 11], 5 * 5 + 7 * 3 + 11 * 2),
    case("h-one-short", True, [2, 3, 4], [5, 7, 11], 5 * 5 + 7 * 3 + 11 * 2 - 1),
    case("h-all-equal", True, [6] * 10, [4] * 10, 119),
    case("h-largest-answer", True, [10**7], [1], 10**9),
    case("h-two-far-apart", True, [1, 10**7], [1, 200], 10**9),
    case("h-slow-and-dear", True, [1] * 5, [200] * 5, 10**9),
]
for i, a in enumerate([(5, 20, 10, 300), (40, 100, 50, 20000), (300, 10**7, 200, 50000), (1000, 1000, 200, 10**6)]):
    tests.append(case(f"h-rand-{i}", True, *rand(rng, *a)))
tests.append(case("h-large-cheap", True, [rng.randint(9 * 10**6, 10**7) for _ in range(3000)], [1] * 3000, 10**9))
tests.append(case("h-large", True, *rand(rng, 10000, 10**7, 200, 10**9)))
(here / "tests.json").write_text(json.dumps(tests, separators=(",", ":")) + "\n")
print(len(tests), "tests")
