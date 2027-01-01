"""Regenerates tests.json deterministically from the Python reference solution, cross-checked
against a table over (dances learned, dances done) that goes one dance at a time."""
import json, random, importlib.util, pathlib

here = pathlib.Path(__file__).parent
spec = importlib.util.spec_from_file_location("solution", here / "solution.py")
mod = importlib.util.module_from_spec(spec); spec.loader.exec_module(mod)


def brute(learn, dance, total):
    inf = float("inf")
    cost = [0] + [inf] * len(learn)  # cost[k]: least time so far with the first k dances learned
    for _ in range(total):
        after = [inf] * len(cost)
        for k, c in enumerate(cost):
            if c == inf: continue
            for j in range(k): after[k] = min(after[k], c + dance[j])
            if k < len(learn): after[k + 1] = min(after[k + 1], c + learn[k] + dance[k])
        cost = after
    return min(cost)


def case(id, hidden, learn, dance, total, explanation=None):
    assert 1 <= len(learn) == len(dance) <= 10**5 and 1 <= total <= 10**9, id
    assert all(0 <= x <= 10**9 for x in learn) and all(1 <= x <= 10**9 for x in dance), id
    got = mod.Solution().leastSeconds(list(learn), list(dance), total)
    if len(learn) ** 2 * total <= 10**6: assert got == brute(learn, dance, total), id
    t = {"id": id, "hidden": hidden, "ctorArgs": [], "calls": [{"method": "leastSeconds", "args": [learn, dance, total]}], "expected": [got]}
    if explanation: t["explanation"] = explanation
    return t


rng = random.Random(29)
def rand(n, a, b):
    return [rng.randint(0, a) for _ in range(n)], [rng.randint(1, b) for _ in range(n)]


for _ in range(600):
    learn, dance = rand(rng.randint(1, 7), rng.choice([0, 5, 30]), rng.choice([3, 12]))
    total = rng.randint(1, 15)
    assert mod.Solution().leastSeconds(list(learn), list(dance), total) == brute(learn, dance, total), (learn, dance, total)

n = 17000
falling = [1000 - i * 900 // n + rng.randint(0, 20) for i in range(n)]
tests = [
    case("s1", False, [6, 1, 9], [5, 3, 1], 4, "11 seconds for dance 0, 4 for the first time of dance 1, and 3 + 3 to repeat it. Learning dance 2 as well would give 11 + 4 + 10 + 1 = 26."),
    case("s2", False, [6, 1, 9], [5, 3, 1], 10, "With more dances to do, dance 2 is worth learning: 11 + 4 + 10 for the first times, then seven more at 1 second each."),
    case("s3", False, [2, 0, 0], [4, 9, 1], 2, "Dance 0 twice: 6 + 4. Two dances are too few to get as far as dance 2."),
    case("h-one", True, [7], [3], 1),
    case("h-one-repeated", True, [1000000000], [1000000000], 1000000000),
    case("h-total-one", True, [5, 0, 0], [5, 1, 1], 1),
    case("h-exactly-all", True, [0, 0, 0, 0], [9, 8, 7, 1], 4),
    case("h-too-few", True, [0, 0, 0, 0, 0], [50, 40, 30, 20, 1], 4),
    case("h-up-then-down", True, [1, 40, 60, 0, 90], [20, 30, 35, 2, 1], 30),
    case("h-cheap-first-time", True, [0, 1, 50], [10, 8, 3], 9),
]
for i, (k, a, b, total) in enumerate([(6, 20, 10, 12), (30, 50, 40, 60), (200, 300, 1000, 150), (500, 10**9, 10**9, 10**9)]):
    tests.append(case(f"h-rand-{i}", True, *rand(k, a, b), total))
tests.append(case("h-large", True, [rng.randint(0, 900) for _ in range(n)], falling, 10**9))
tests.append(case("h-large-few", True, rand(3000, 500, 10)[0], falling[:3000], 2500))
(here / "tests.json").write_text(json.dumps(tests, separators=(",", ":")) + "\n")
print(len(tests), "tests")
