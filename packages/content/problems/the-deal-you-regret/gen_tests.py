"""Regenerates tests.json deterministically from the Python reference solution, cross-checked
against a scan over all earlier deals for every question."""
import json, random, importlib.util, pathlib

here = pathlib.Path(__file__).parent
spec = importlib.util.spec_from_file_location("solution", here / "solution.py")
mod = importlib.util.module_from_spec(spec); spec.loader.exec_module(mod)

def brute(commands):
    out = []
    for i, c in enumerate(commands):
        if c[0] != 3: continue
        values = [d[2] for d in commands[:i] if d[0] == 1 and d[1] == c[1]]
        answer, most = -1, 1
        for j, d in enumerate(commands[:i]):
            if values and d[0] == 2 and d[1] == c[1]:
                loss = d[2] - values[-1] if d[3] > 0 else values[-1] - d[2]
                if loss >= most: answer, most = j, loss
        out.append(answer)
    return out


def case(id, hidden, commands, explanation=None):
    assert 1 <= len(commands) <= 10**5
    assert all(c[0] in (1, 2, 3) and len(c) == (0, 3, 4, 2)[c[0]] and all(1 <= x <= 10**9 for x in c[1:3]) for c in commands)
    assert all(1 <= abs(c[3]) <= 10**4 for c in commands if c[0] == 2)
    got = mod.Solution().worstDeals([list(c) for c in commands])
    if len(commands) <= 2000: assert got == brute(commands), id
    t = {"id": id, "hidden": hidden, "ctorArgs": [], "calls": [{"method": "worstDeals", "args": [commands]}], "expected": [got]}
    if explanation: t["explanation"] = explanation
    return t


def rand(rng, n, coins, low, high, weights):
    out = []
    for _ in range(n):
        kind, coin = rng.choices((1, 2, 3), weights)[0], rng.randint(1, coins)
        if kind == 1: out.append([1, coin, rng.randint(low, high)])
        elif kind == 2: out.append([2, coin, rng.randint(low, high), rng.choice([-1, 1]) * rng.randint(1, 50)])
        else: out.append([3, coin])
    return out


rng = random.Random(689)
M = 10**9
tests = [
    case("s1", False, [[1, 7, 100], [2, 7, 104, 5], [2, 7, 90, -1], [3, 7], [1, 7, 95], [3, 7], [1, 7, 110], [3, 7]],
         "The three questions of the table: at a value of 100 the sale loses 10, at 95 the purchase loses 9, at 110 the sale loses 20."),
    case("s2", False, [[2, 4, 60, 3], [3, 4], [1, 4, 60], [3, 4], [1, 4, 50], [3, 4], [2, 4, 60, 1], [2, 4, 40, -9], [3, 4], [2, 4, 60, 2], [3, 4]],
         "At first the coin has no value, then nothing is lost at a value of 60. At 50 deal 0 loses 10. After that deals 0, 6 and 7 all lose 10 per coin, and 7 is the latest; then deal 9 loses 10 as well."),
    case("s3", False, [[1, 1, 20], [1, 2, 20], [2, 1, 25, 1], [2, 2, 22, 100], [3, 1], [3, 2], [3, 3], [1, 1, 30], [3, 1], [3, 2]],
         "Each kind of coin has its own deals and value. Nothing is known about coin 3. When coin 1 rises to 30, its only deal is a gain."),
    case("h-one-question", True, [[3, 1]]),
    case("h-value-but-no-deal", True, [[1, 5, 10], [3, 5], [2, 6, 50, 1], [3, 5], [3, 6]]),
    case("h-count-is-no-weight", True, [[1, 1, 100], [2, 1, 101, 10**4], [2, 1, 103, 1], [3, 1], [2, 1, 99, -10**4], [2, 1, 95, -1], [3, 1]]),
    case("h-all-gains", True, [[1, 1, 100], [2, 1, 90, 1], [2, 1, 110, -1], [3, 1], [2, 1, 100, 1], [2, 1, 100, -1], [3, 1], [1, 1, 89], [3, 1], [1, 1, 111], [3, 1]]),
    case("h-tie-buy-later", True, [[2, 1, 96, -2], [2, 1, 104, 2], [1, 1, 100], [3, 1], [2, 1, 96, -2], [3, 1]]),
    case("h-extremes", True, [[2, M, M, 1], [2, M, 1, -1], [1, M, 1], [3, M], [1, M, M], [3, M]]),
]
for i, a in enumerate([(40, 1, 1, 10, (2, 3, 3)), (300, 3, 1, 20, (3, 3, 4)), (1000, 8, 50, 90, (3, 2, 4)), (1500, 40, 1, M, (2, 3, 4)), (1500, 500, 1, 50, (2, 3, 3))]):
    tests.append(case(f"h-rand-{i}", True, rand(rng, *a)))
big = [[2, 1, rng.randint(3000, 4500), rng.randint(1, 9)] if i % 2 else [2, 1, rng.randint(4500, 6000), -rng.randint(1, 9)] for i in range(4500)]
for i in range(3000):
    big += [[1, 1, rng.randint(1000, 9000)], [3, 1]]
tests.append(case("h-large-one-coin", True, big))
(here / "tests.json").write_text(json.dumps(tests, separators=(",", ":")) + "\n")
print(len(tests), "tests")
