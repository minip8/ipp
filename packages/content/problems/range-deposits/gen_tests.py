"""Regenerates tests.json deterministically from the Python reference solution, cross-checked
against a dense difference array on small n."""
import json, random, importlib.util, pathlib

here = pathlib.Path(__file__).parent
spec = importlib.util.spec_from_file_location("solution", here / "solution.py")
mod = importlib.util.module_from_spec(spec); spec.loader.exec_module(mod)


def dense(n, deposits):
    bal = [0] * (n + 2)
    for a, b, v in deposits:
        for i in range(a, b + 1):
            bal[i] += v
    return max(bal[1:n + 1])


def case(id, hidden, n, deposits, explanation=None):
    got = mod.Solution().highestBalance(n, [list(d) for d in deposits])
    if n <= 2000:
        assert got == dense(n, deposits), id
    t = {"id": id, "hidden": hidden, "ctorArgs": [], "calls": [{"method": "highestBalance", "args": [n, deposits]}],
         "expected": [got]}
    if explanation: t["explanation"] = explanation
    return t


def rand(rng, n, m, amt):
    out = []
    for _ in range(m):
        a = rng.randint(1, n); b = rng.randint(a, min(n, a + rng.choice([0, 5, n])))
        out.append([a, b, rng.randint(0, amt)])
    return out


rng = random.Random(21)
tests = [
    case("s1", False, 5, [[1, 2, 100], [2, 5, 100], [3, 4, 100]], "Balances end as [100, 200, 200, 200, 100]."),
    case("s2", False, 10, [[1, 3, 5], [4, 6, 7], [7, 10, 6]], "The ranges do not overlap: the best single deposit wins."),
    case("s3", False, 1000000000, [[1, 1000000000, 3], [500000000, 500000000, 4]], "Accounts go up to 10^9: only one account gets both deposits."),
    case("h-zero-amounts", True, 4, [[1, 4, 0], [2, 3, 0]]),
    case("h-touching", True, 6, [[1, 3, 10], [3, 6, 10], [4, 6, 1]]),
    case("h-end-then-start", True, 6, [[1, 3, 10], [4, 6, 10]]),
    case("h-single-account", True, 1, [[1, 1, 7], [1, 1, 8]]),
    case("h-overflow", True, 1000000000, [[1, 1000000000, 10**9]] * 5 + [[999999999, 1000000000, 10**9]] * 3),
]
for i, (n, m, amt) in enumerate([(10, 5, 10), (50, 30, 100), (500, 300, 10**6), (2000, 1000, 10**9), (10**9, 3000, 10**9), (10**9, 6000, 10**9)]):
    tests.append(case(f"h-rand-{i}", True, n, rand(rng, n, m, amt)))
(here / "tests.json").write_text(json.dumps(tests, separators=(",", ":")) + "\n")
print(len(tests), "tests")
