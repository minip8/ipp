"""Regenerates tests.json deterministically from the Python reference solution, cross-checked
against a search for each scan's next two scans."""
import json, random, importlib.util, pathlib

here = pathlib.Path(__file__).parent
spec = importlib.util.spec_from_file_location("solution", here / "solution.py")
mod = importlib.util.module_from_spec(spec); spec.loader.exec_module(mod)

def brute(scans):
    def after(s):
        later = [r for r in scans if r[0] == s[0] and r[1] > s[1]]
        return min(later, key=lambda r: r[1]) if later else None
    made = []
    for s in scans:
        second = after(s)
        third = second and after(second)
        if third and [s[2], second[2], third[2], s[0]] not in made: made.append([s[2], second[2], third[2], s[0]])
    out = []
    for m in made:
        entry = m[:3] + [sum(o[:3] == m[:3] for o in made)]
        if entry not in out: out.append(entry)
    out.sort(); out.sort(key=lambda e: e[3], reverse=True)
    return out


def case(id, hidden, scans, explanation=None):
    assert len({(v, t) for v, t, _ in scans}) == len(scans), id
    got = mod.Solution().commonTrios([list(s) for s in scans])
    if len(scans) <= 300: assert got == brute(scans), id
    t = {"id": id, "hidden": hidden, "ctorArgs": [], "calls": [{"method": "commonTrios", "args": [scans]}], "expected": [got]}
    if explanation: t["explanation"] = explanation
    return t


def rand(rng, n, visitors, stops, span):
    who = {}
    for _ in range(n): v = rng.choice(visitors); who[v] = who.get(v, 0) + 1
    scans = [[v, t, rng.choice(stops)] for v, k in who.items() for t in rng.sample(range(span), k)]
    rng.shuffle(scans)
    return scans


def loop(visitor, stops, start=0):
    return [[visitor, start + i, s] for i, s in enumerate(stops)]


rng = random.Random(131)
tests = [
    case("s1", False, [[7, 30, 2], [9, 5, 1], [7, 10, 1], [9, 11, 2], [7, 40, 1], [9, 8, 4], [7, 20, 4], [9, 20, 4], [9, 14, 1], [9, 26, 2]],
         "Visitor 7 goes 1, 4, 2, 1 and visitor 9 goes 1, 4, 2, 1, 4, 2. Two trios are made by both; (2, 1, 4) only by visitor 9."),
    case("s2", False, [[1, 3, 5], [2, 1, 5], [1, 1, 5], [2, 3, 6], [1, 2, 5], [2, 2, 5], [1, 4, 5]],
         "Visitor 1 scans four times at stop 5, so (5, 5, 5) is made twice by the same person and counts once. Visitor 2 makes (5, 5, 6)."),
    case("s3", False, [[3, 10, 1], [4, 20, 2], [3, 30, 3], [4, 40, 1]], "Neither visitor has three scans, so there is no trio."),
    case("h-one", True, [[1, 0, 1]]),
    case("h-exactly-three", True, [[5, 9, 3], [5, 1, 1], [5, 4, 2]]),
    case("h-interleaved", True, [[v, 10 * i + v, s] for i, s in enumerate([8, 6, 7, 8, 6]) for v in (1, 2, 3)]),
    case("h-same-times", True, loop(1, [1, 2, 3, 4]) + loop(2, [2, 3, 4, 1]) + loop(3, [4, 3, 2, 1])),
    case("h-not-adjacent", True, loop(1, [1, 9, 2, 9, 3]) + loop(2, [1, 2, 3])),
    case("h-digits-run-together", True, loop(1, [1, 11, 2]) + loop(2, [11, 1, 2]) + loop(3, [1, 1, 12]) + loop(4, [1, 11, 2])),
    case("h-ties", True, loop(1, [10, 9, 2, 10, 1]) + loop(2, [9, 2, 10, 9]) + loop(3, [2, 10, 1, 1])),
    case("h-limits", True, [[10**9, 10**9, 10**9], [10**9, 0, 1], [10**9, 5, 10**9], [1, 10**9, 10**9], [1, 0, 1], [1, 7, 10**9]]),
]
for i, (n, v, s, span) in enumerate([(25, 4, 2, 40), (80, 12, 3, 100), (200, 20, 4, 60), (300, 3, 5, 10**9)]):
    tests.append(case(f"h-rand-{i}", True, rand(rng, n, rng.sample(range(1, 1000), v), range(1, s + 1), span)))
tests.append(case("h-large-many-visitors", True, rand(rng, 5000, range(1, 1601), range(1, 8), 9999)))
tests.append(case("h-large-one-visitor", True, rand(rng, 2500, [1], range(1, 8), 9999)))
(here / "tests.json").write_text(json.dumps(tests, separators=(",", ":")) + "\n")
print(len(tests), "tests")
