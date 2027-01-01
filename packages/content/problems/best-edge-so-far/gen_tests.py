"""Regenerates tests.json deterministically from the Python reference solution, cross-checked
against adding up every trader's trades again after each trade."""
import json, random, importlib.util, pathlib

here = pathlib.Path(__file__).parent
spec = importlib.util.spec_from_file_location("solution", here / "solution.py")
mod = importlib.util.module_from_spec(spec); spec.loader.exec_module(mod)

def brute(trades):
    out = []
    for n in range(1, len(trades) + 1):
        best = None
        for who in sorted({t[0] for t in trades[:n]}):
            total = 0
            for t, q, p, v in trades[:n]:
                if t == who: total += abs(q) * (v - p if q > 0 else p - v)
            if best is None or total > best[0]: best = (total, who)
        out.append(best[1])
    return out


def case(id, hidden, trades, explanation=None):
    got = mod.Solution().leaders([list(t) for t in trades])
    if len(trades) <= 120: assert got == brute(trades), id
    t = {"id": id, "hidden": hidden, "ctorArgs": [], "calls": [{"method": "leaders", "args": [trades]}], "expected": [got]}
    if explanation: t["explanation"] = explanation
    return t


def rand(rng, n, traders, size, around, spread):
    return [[rng.choice(traders), rng.choice([-1, 1]) * rng.randint(1, size), around + rng.randint(-spread, spread),
             around + rng.randint(-spread, spread)] for _ in range(n)]


def falling(rng, traders, n):
    """Everybody makes one good trade, then whoever leads keeps making bad ones."""
    score, trades = {}, []
    for who in rng.sample(range(1, traders + 1), traders):
        score[who] = rng.randint(40, 90)
        trades.append([who, 1, 10, 10 + score[who]])
    for _ in range(n):
        who = min(score, key=lambda w: (-score[w], w))
        loss = rng.randint(1, 30)
        score[who] -= loss
        trades.append([who, -1, 50, 50 + loss])
    return trades


rng = random.Random(21)
for _ in range(300):
    small = rand(rng, 12, [1, 2, 3, 4], 2, 5, 2)
    assert mod.Solution().leaders(small) == brute(small), small

tests = [
    case("s1", False, [[7, 10, 98, 100], [4, -5, 103, 100], [4, 5, 99, 100], [7, -2, 97, 101], [9, 3, 90, 101]],
         "The scores after the last trade are 12 for trader 7, 20 for trader 4 and 33 for trader 9."),
    case("s2", False, [[2, 1, 60, 50], [5, 1, 53, 50], [5, 2, 54, 50]],
         "All edges are negative: -10, -3 and -8. Trader 2 leads alone at first, then trader 5 with -3. The last trade takes trader 5 down to -11, so trader 2 leads with -10."),
    case("s3", False, [[3, 4, 20, 25], [1, 2, 20, 25], [8, -4, 25, 20], [3, -1, 20, 21], [8, 10, 21, 20]],
         "After three trades, 3 and 8 both have 20 and the smaller number leads. Trader 3 drops to 19, so 8 leads. Then 8 drops to 10, equal to trader 1, and 3 leads again with 19."),
    case("h-one", True, [[10**9, -1, 0, 10**6]]),
    case("h-no-edge", True, [[6, 5, 10, 10], [5, -5, 10, 10], [9, 1, 0, 0], [4, 1, 7, 7]]),
    case("h-back-to-same-score", True, [[1, 1, 0, 5], [2, 1, 0, 4], [1, 1, 3, 0], [1, 1, 0, 3], [1, 1, 3, 0], [2, 1, 4, 0], [2, 1, 0, 2]]),
    case("h-one-trader", True, rand(rng, 40, [77], 10, 500, 20)),
    case("h-big-scores", True, [[i % 3 + 1, 10**4, 0, 10**6 - i % 7] for i in range(300)] + [[i % 3 + 1, -10**4, 0, 10**6 - i % 5] for i in range(600)]),
    case("h-ties", True, rand(rng, 120, list(range(1, 9)), 1, 10, 1)),
    case("h-rand-0", True, rand(rng, 60, [3, 14, 15, 92], 5, 100, 4)),
    case("h-rand-1", True, rand(rng, 120, rng.sample(range(1, 10**9), 30), 10**4, 500000, 500000)),
    case("h-rand-2", True, rand(rng, 1000, list(range(1, 50)), 9, 50, 5)),
    case("h-falling-small", True, falling(rng, 20, 100)),
    case("h-falling-large", True, falling(rng, 3000, 4500)),
]
(here / "tests.json").write_text(json.dumps(tests, separators=(",", ":")) + "\n")
print(len(tests), "tests")
