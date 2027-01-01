"""Regenerates tests.json deterministically from the Python reference solution, cross-checked
against the set of lifeguards in every single minute."""
import json, random, importlib.util, pathlib

here = pathlib.Path(__file__).parent
spec = importlib.util.spec_from_file_location("solution", here / "solution.py")
mod = importlib.util.module_from_spec(spec); spec.loader.exec_module(mod)


def solve(shifts, k, d):
    return mod.Solution().earliestStart([list(s) for s in shifts], k, d)


def brute(shifts, k, d):
    there = [set() for _ in range(max(s[2] for s in shifts))]
    for g, a, b in shifts:
        for m in range(a, b): there[m].add(g)
    run = 0
    for m, guards in enumerate(there):
        run = run + 1 if len(guards) >= k else 0
        if run == d: return m - d + 1
    return -1


def case(id, hidden, shifts, k, d, explanation=None):
    got = solve(shifts, k, d)
    if max(s[2] for s in shifts) <= 3000: assert got == brute(shifts, k, d), id
    t = {"id": id, "hidden": hidden, "ctorArgs": [], "calls": [{"method": "earliestStart", "args": [shifts, k, d]}], "expected": [got]}
    if explanation: t["explanation"] = explanation
    return t


def rand(rng, n, guards, span, longest):
    shifts = []
    for _ in range(n):
        a = rng.randrange(span)
        shifts.append([rng.randint(1, guards), a, min(span, a + rng.randint(1, longest))])
    return shifts


def longest_window(shifts, k):
    """The largest d that still has an answer, or 1."""
    lo, hi = 1, 10**9
    while lo < hi:
        mid = (lo + hi + 1) // 2
        if solve(shifts, k, mid) >= 0: lo = mid
        else: hi = mid - 1
    return lo


rng = random.Random(31)
tests = [
    case("s1", False, [[1, 0, 40], [3, 25, 50], [2, 10, 25], [1, 30, 60]], 2, 30,
         "Two lifeguards are there from minute 10 until 50. Lifeguard 3 takes over from 2 at minute 25 without a gap."),
    case("s2", False, [[7, 0, 20], [7, 5, 15], [4, 12, 22], [9, 20, 30]], 2, 8,
         "From 5 until 12 there are two shifts but only lifeguard 7. Two different ones are there from 12 until 22, first 7 and 4, then 4 and 9."),
    case("s3", False, [[1, 0, 10], [2, 0, 10], [1, 11, 20], [2, 11, 20]], 2, 11,
         "Nobody is there in minute 10, so the longest time with two lifeguards is 10 minutes."),
    case("h-one-exact", True, [[5, 3, 9]], 1, 6),
    case("h-one-short", True, [[5, 3, 9]], 1, 7),
    case("h-too-few-guards", True, [[1, 0, 50], [1, 0, 50], [2, 0, 50]], 3, 1),
    case("h-same-guard-touching", True, [[1, 10, 20], [1, 0, 10], [2, 0, 9], [2, 9, 20]], 2, 20),
    case("h-inner-shift", True, [[1, 0, 100], [1, 10, 20], [1, 30, 40], [2, 15, 90]], 2, 75),
    case("h-above-k", True, [[1, 0, 30], [2, 5, 40], [3, 10, 20], [4, 12, 18], [1, 30, 45]], 2, 35),
    case("h-double-handover", True, [[1, 0, 10], [2, 0, 10], [3, 10, 20], [4, 10, 20]], 2, 20),
    case("h-wide", True, [[10**9, 0, 10**9], [1, 0, 10**9]], 2, 10**9),
    case("h-second-stretch", True, [[1, 2, 8], [2, 1, 7], [1, 100, 107], [2, 101, 120], [3, 107, 108]], 2, 7),
]
for i, (n, guards, span, longest, k) in enumerate([(12, 4, 60, 15, 2), (60, 8, 400, 40, 3), (150, 20, 1000, 80, 7), (400, 12, 3000, 150, 9)]):
    shifts = rand(rng, n, guards, span, longest)
    tests.append(case(f"h-rand-{i}", True, shifts, k, longest_window(shifts, k)))
shifts = rand(rng, 200, 15, 2000, 100)
tests.append(case("h-rand-none", True, shifts, 5, longest_window(shifts, 5) + 1))
shifts = rand(rng, 5000, 400, 10**9, 3 * 10**7)
tests.append(case("h-large", True, shifts, 75, longest_window(shifts, 75)))
(here / "tests.json").write_text(json.dumps(tests, separators=(",", ":")) + "\n")
print(len(tests), "tests")
for t in tests: print(t["id"], t["calls"][0]["args"][1:], t["expected"])
