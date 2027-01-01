"""Regenerates tests.json deterministically from the Python reference solution, cross-checked
against adding up all bills for every question."""
import json, random, importlib.util, pathlib

here = pathlib.Path(__file__).parent
spec = importlib.util.spec_from_file_location("solution", here / "solution.py")
mod = importlib.util.module_from_spec(spec); spec.loader.exec_module(mod)

def brute(savings, bills, requests):
    plan, out = {i: tuple(b) for i, b in enumerate(bills)}, []
    for r in requests:
        if len(r) == 3: plan[r[0]] = (r[1], r[2])
        else: out.append(savings - sum(a for a, d in plan.values() if d <= r[0]))
    return out


def case(id, hidden, savings, bills, requests, explanation=None):
    assert 0 <= savings <= 10**9 and 1 <= len(bills) <= 5 * 10**4 and 1 <= len(requests) <= 5 * 10**4
    assert all(0 <= a <= 10**6 and 1 <= d <= 10**5 for a, d in bills)
    assert all(len(r) in (1, 3) and 1 <= r[-1] <= 10**5 for r in requests)
    assert all(0 <= r[0] < len(bills) and 0 <= r[1] <= 10**6 for r in requests if len(r) == 3)
    got = mod.Solution().balances(savings, [list(b) for b in bills], [list(r) for r in requests])
    if len(requests) <= 1000: assert got == brute(savings, bills, requests), id
    t = {"id": id, "hidden": hidden, "ctorArgs": [], "calls": [{"method": "balances", "args": [savings, bills, requests]}], "expected": [got]}
    if explanation: t["explanation"] = explanation
    return t


def rand(rng, n, m, days, most, share):
    bills = [[rng.randint(0, most), rng.randint(1, days)] for _ in range(n)]
    requests = [[rng.randrange(n), rng.randint(0, most), rng.randint(1, days)] if rng.random() < share else [rng.randint(1, days)] for _ in range(m)]
    return rng.randint(0, n * most // 2), bills, requests


rng = random.Random(307)
D, A = 10**5, 10**6
tests = [
    case("s1", False, 1000, [[300, 10], [50, 4], [200, 10]], [[9], [10], [0, 350, 12], [10], [12], [1, 0, 4], [4]],
         "1000 - 50, then 1000 - 50 - 300 - 200. With bill 0 on day 12: 1000 - 50 - 200 and 1000 - 50 - 200 - 350. Without bill 1 nothing is paid by day 4."),
    case("s2", False, 20, [[30, 5]], [[4], [5], [100000], [0, 30, 6], [5], [0, 10, 5], [5]],
         "The bill is paid on day 5 and leaves the account at -10 from then on. Moved to day 6 it no longer counts on day 5. In the end it is 10 euros on day 5."),
    case("s3", False, 0, [[1, 3], [1, 3], [5, 1]], [[3], [2], [1, 7, 2], [2], [3], [1]],
         "Two equal bills on day 3 both count. Bill 1 then becomes 7 euros on day 2, while bill 0 stays as it is."),
    case("h-one", True, 10**9, [[0, 1]], [[1]]),
    case("h-no-question", True, 5, [[1, 1], [2, 2]], [[0, 3, 1], [1, 4, 2]]),
    case("h-same-bill-again", True, 100, [[10, 50], [1, 1]], [[0, 20, 50], [0, 30, 50], [50], [0, 30, 50], [50], [0, 5, 1], [49], [0, 7, 100000], [99999], [100000]]),
    case("h-edges-of-the-plan", True, 7, [[1, 1], [2, D], [4, 65536]], [[1], [65535], [65536], [D - 1], [D], [0, 1, D], [1], [D], [1, 2, 1], [1], [65536]]),
    case("h-far-below-zero", True, 0, [[A, 1]] * 2200, [[1], [D], [2199, 0, 1], [D]]),
]
for i, a in enumerate([(5, 30, 8, 9, 0.4), (40, 200, 30, 100, 0.5), (200, 600, 1000, A, 0.3), (10, 400, D, A, 0.8), (400, 400, 50, 1000, 0.5)]):
    tests.append(case(f"h-rand-{i}", True, *rand(rng, *a)))
tests.append(case("h-large", True, *rand(rng, 7000, 5500, D, 9, 0.25)))
(here / "tests.json").write_text(json.dumps(tests, separators=(",", ":")) + "\n")
print(len(tests), "tests")
