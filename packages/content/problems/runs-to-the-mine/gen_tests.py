"""Regenerates tests.json deterministically from the Python reference solution, cross-checked
against a table of the most runs possible by each time, whichever openings are taken."""
import json, random, importlib.util, pathlib

here = pathlib.Path(__file__).parent
spec = importlib.util.spec_from_file_location("solution", here / "solution.py")
mod = importlib.util.module_from_spec(spec); spec.loader.exec_module(mod)

def brute(out, back, runs):
    """Time by time, the most complete runs possible at each end, for any choice of openings."""
    at_camp, at_mine = 0, -1  # most complete runs when standing there, -1 if impossible
    first = {}  # number of runs -> earliest time
    for t in sorted({*out, *back}):
        a, b = out.count(t), back.count(t)
        new_camp, new_mine = at_camp, at_mine
        for start, place in ((at_camp, 0), (at_mine, 1)):
            if start < 0: continue
            left, done = [a, b], start
            while left[place]:
                left[place] -= 1
                if place == 1: done += 1
                place ^= 1
                if place == 0: new_camp = max(new_camp, done)
                else: new_mine = max(new_mine, done)
        at_camp, at_mine = new_camp, new_mine
        for r in range(1, at_camp + 1): first.setdefault(r, t)
    return first.get(runs, -1)


def case(id, hidden, out, back, runs, explanation=None):
    got = mod.Solution().endOfRuns(out, back, runs)
    if len(out) + len(back) <= 1000: assert got == brute(out, back, runs), id
    t = {"id": id, "hidden": hidden, "ctorArgs": [], "calls": [{"method": "endOfRuns", "args": [out, back, runs]}], "expected": [got]}
    if explanation: t["explanation"] = explanation
    return t


def times(rng, n, last): return sorted(rng.randint(0, last) for _ in range(n))


def most(out, back):
    """The largest number of runs that is possible."""
    return max([0] + [r for r in range(1, min(len(out), len(back)) + 1) if mod.Solution().endOfRuns(out, back, r) >= 0])


rng = random.Random(377)
for _ in range(3000):
    last = rng.randint(0, 12)
    out, back = times(rng, rng.randint(0, 7), last), times(rng, rng.randint(0, 7), last)
    for r in range(1, 8): assert mod.Solution().endOfRuns(out, back, r) == brute(out, back, r), (out, back, r)

B = 10**9
tests = [
    case("s1", False, [0, 3, 3, 9, 12], [2, 3, 3, 7, 11], 4, "Out and back at 0 and 2, 3 and 3, 3 and 3, then 9 and 11."),
    case("s2", False, [5], [5, 5], 2, "The first run ends at 5. The only opening to the mine has been used, so there is no second run."),
    case("s3", False, [4, 6, 10], [1, 3, 8, 9], 1, "The miner reaches the mine at 4. The next opening back is at 8."),
    case("h-no-way-out", True, [], [1, 2, 3], 1),
    case("h-no-way-back", True, [1, 2, 3], [], 1),
    case("h-back-too-early", True, [5, 6, 7], [1, 2, 4], 1),
    case("h-last-times", True, [0, B], [B, B], 2),
    case("h-stuck-at-mine", True, [1, 4, 9], [2, 5, 8], 3),
    case("h-more-than-listed", True, [1, 2, 3], [1, 2, 3], 10**5),
]
for i, (n, m, last) in enumerate([(12, 12, 20), (60, 40, 500), (400, 500, 300), (500, 500, B)]):
    out, back = times(rng, n, last), times(rng, m, last)
    tests.append(case(f"h-rand-{i}", True, out, back, most(out, back)))
out, back = times(rng, 500, 900), times(rng, 500, 900)
tests.append(case("h-rand-one-too-many", True, out, back, most(out, back) + 1))
out = list(range(0, 20000, 2))
tests.append(case("h-large-in-turn", True, out, [t + 1 for t in out], 10000))
tests.append(case("h-large-same-time", True, [7] * 10000, [7] * 10000, 10000))
(here / "tests.json").write_text(json.dumps(tests, separators=(",", ":")) + "\n")
print(len(tests), "tests")
