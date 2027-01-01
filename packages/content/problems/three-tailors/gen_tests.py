"""Regenerates tests.json deterministically from the Python reference solution, cross-checked
against a minute-by-minute walk through every situation the workshop can be in, and on larger
times against every assignment with every order."""
import json, random, importlib.util, pathlib, itertools, time

here = pathlib.Path(__file__).parent
spec = importlib.util.spec_from_file_location("solution", here / "solution.py")
mod = importlib.util.module_from_spec(spec); spec.loader.exec_module(mod)
solve = lambda garments: mod.Solution().earliestFinish([[list(s) for s in g] for g in garments])

def by_minute(garments):
    """A situation: steps finished per garment, and per tailor what they work on and for how long still."""
    todo = tuple(map(len, garments))
    now = {((0,) * len(garments), ((-1, 0),) * 3)}
    for minute in range(sum(max(s) for g in garments for s in g) + 1):
        if any(done == todo for done, _ in now): return minute
        later = set()
        for done, hands in now:
            busy = {g for g, _ in hands if g != -1}
            waiting = [g for g in range(len(garments)) if g not in busy and done[g] < todo[g]]
            options = [[h] if h[0] != -1 else [(-1, 0)] + [(g, garments[g][done[g]][t]) for g in waiting] for t, h in enumerate(hands)]
            for pick in itertools.product(*options):
                at = [g for g, _ in pick if g != -1]
                if len(at) != len(set(at)): continue
                d, h = list(done), []
                for g, left in pick:
                    if left == 1: d[g] += 1
                    h.append((g, left - 1) if left > 1 else (-1, 0))
                later.add((tuple(d), tuple(h)))
        now = later


def every_plan(garments):
    """Every order of all steps and every assignment, each step as early as it can."""
    order = [g for g, steps in enumerate(garments) for _ in steps]
    best = 10**9
    for seq in set(itertools.permutations(order)):
        for who in itertools.product(range(3), repeat=len(seq)):
            step, ready, free = [0] * len(garments), [0] * len(garments), [0] * 3
            for g, t in zip(seq, who):
                ready[g] = free[t] = max(ready[g], free[t]) + garments[g][step[g]][t]
                step[g] += 1
            best = min(best, max(ready))
    return best


def rand(rng, lengths, low, high):
    return [[[rng.randint(low, high) for _ in range(3)] for _ in range(n)] for n in lengths]


rng = random.Random(44)
for lengths in [(1, 1), (2, 1), (2, 2), (1, 1, 1), (3, 1), (2, 1, 1), (1, 1, 1, 1), (3, 2)] * 12:
    g = rand(rng, lengths, 1, 5)
    assert solve(g) == by_minute(g), g
for lengths in [(2, 2), (2, 1, 1), (3, 2), (2, 2, 1)] * 2:
    g = rand(rng, lengths, 1, 10**4)
    assert solve(g) == every_plan(g), g

worst = 0
def case(id, hidden, garments, explanation=None):
    global worst
    began = time.perf_counter()
    got = solve(garments)
    worst = max(worst, time.perf_counter() - began)
    assert sum(map(len, garments)) <= 8
    if max(x for g in garments for s in g for x in s) <= 50 and sum(map(len, garments)) <= 5: assert got == by_minute(garments), id
    t = {"id": id, "hidden": hidden, "ctorArgs": [], "calls": [{"method": "earliestFinish", "args": [garments]}], "expected": [got]}
    if explanation: t["explanation"] = explanation
    return t


# Tailor 0 is the best at everything, the others are not far behind.
star = [[[10 + a, 13 + b, 14 + c] for a, b, c in row] for row in [[(0, 1, 2), (3, 0, 1)], [(1, 1, 0), (2, 3, 1)], [(4, 0, 3), (0, 2, 2)], [(2, 4, 0), (1, 0, 5)]]]
tests = [
    case("s1", False, [[[4, 6, 9], [2, 3, 8]], [[4, 5, 9]]], "Tailor 0 does both steps of garment 0 (0 to 4, 4 to 6) while tailor 1 does garment 1 (0 to 5)."),
    case("s2", False, [[[5, 20, 20], [20, 1, 20]], [[1, 20, 20], [20, 5, 20]]],
         "Tailor 0 does the first step of garment 1 (0 to 1) and then of garment 0 (1 to 6). Tailor 1 does the second step of garment 1 (1 to 6) and then of garment 0 (6 to 7)."),
    case("s3", False, [[[50, 1, 50], [1, 50, 50], [50, 10, 50]], [[10, 50, 50]]],
         "Garment 0 passes from tailor 1 (0 to 1) to tailor 0 (1 to 2) and back to tailor 1 (2 to 12). Tailor 0 does garment 1 from 2 to 12."),
    case("h-one-step", True, [[[9, 4, 7]]]),
    case("h-one-garment", True, rand(rng, (8,), 1, 10**4)),
    case("h-all-on-one", True, [[[1, 100, 100]]] * 8),
    case("h-all-equal", True, [[[7, 7, 7]]] * 8),
    case("h-equal-pairs", True, [[[5, 5, 5], [5, 5, 5]]] * 4),
    case("h-star", True, star),
    case("h-slow-is-right", True, [[[3, 4, 9]], [[3, 4, 9]], [[3, 9, 7]], [[3, 9, 9]]]),
]
for i, (lengths, low, high) in enumerate([((2, 2, 1), 1, 9), ((3, 2), 1, 9), ((1,) * 8, 1, 10**4), ((2, 2, 2, 2), 1, 10**4), ((3, 3, 2), 5000, 10**4), ((4, 4), 1, 10**4), ((1, 2, 1, 2, 2), 8000, 10**4), ((1, 1, 1, 1, 2, 2), 9000, 10**4)]):
    tests.append(case(f"h-rand-{i}", True, rand(rng, lengths, low, high)))
(here / "tests.json").write_text(json.dumps(tests, separators=(",", ":")) + "\n")
print(len(tests), "tests, slowest", round(worst, 3), "s")
