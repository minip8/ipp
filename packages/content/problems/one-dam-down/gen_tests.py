"""Regenerates tests.json deterministically from the Python reference solution, cross-checked
against removing every dam and letting the water spread again."""
import json, random, importlib.util, pathlib, time

here = pathlib.Path(__file__).parent
spec = importlib.util.spec_from_file_location("solution", here / "solution.py")
mod = importlib.util.module_from_spec(spec); spec.loader.exec_module(mod)

def last_field(land, gone):
    ground = {(r, c) for r, row in enumerate(land) for c, ch in enumerate(row) if ch != "#"} | {gone}
    dry = {(r, c) for r, row in enumerate(land) for c, ch in enumerate(row) if ch == "F"}
    wet = {(r, c) for r, row in enumerate(land) for c, ch in enumerate(row) if ch == "S"}
    for minute in range(len(land) * len(land[0]) + 1):
        dry -= wet
        if not dry: return minute
        wet = wet | {p for r, c in wet for p in ((r + 1, c), (r - 1, c), (r, c + 1), (r, c - 1)) if p in ground}
    return 10**9


def brute(land):
    dams = [(r, c) for r, row in enumerate(land) for c, ch in enumerate(row) if ch == "#"]
    best = min((last_field(land, d), d) for d in [(-1, -1)] + dams)
    return [best[0], *best[1]] if best[0] < 10**9 else [-1, -1, -1]


def case(id, hidden, land, explanation=None):
    text = "".join(land)
    assert "S" in text and 1 <= text.count("F") <= 6 and len({len(row) for row in land}) == 1, id
    got = mod.Solution().bestDam(list(land))
    if len(text) <= 150: assert got == brute(land), id
    t = {"id": id, "hidden": hidden, "ctorArgs": [], "calls": [{"method": "bestDam", "args": [land]}], "expected": [got]}
    if explanation: t["explanation"] = explanation
    return t


def rand(rng, R, C, dams, springs, fields):
    g = [["#" if rng.random() < dams else "." for _ in range(C)] for _ in range(R)]
    for i, (r, c) in enumerate(rng.sample([(r, c) for r in range(R) for c in range(C)], springs + fields)):
        g[r][c] = "S" if i < springs else "F"
    return ["".join(row) for row in g]


def walls(rng, size, every, gaps):
    """Rooms: full walls every few rows, each with a few gaps, the spring in the first room."""
    g = [["." for _ in range(size)] for _ in range(size)]
    for r in range(every, size, every):
        g[r] = ["#"] * size
        for c in rng.sample(range(size), gaps): g[r][c] = "."
    g[0][0] = "S"
    for c in rng.sample(range(size), 6): g[size - 1][c] = "F"
    return ["".join(row) for row in g]


rng = random.Random(31)
kinds = [0, 0, 0]
for _ in range(2500):
    R, C = rng.choice([(1, 6), (2, 5), (3, 4), (4, 4), (4, 5), (5, 5)])
    g = rand(rng, R, C, rng.choice([0.2, 0.35, 0.5]), rng.randint(1, 2), rng.randint(1, 3))
    want = brute(g)
    assert mod.Solution().bestDam(g) == want, g
    kinds[0 if want[0] < 0 else 1 if want[1] < 0 else 2] += 1
assert min(kinds) > 50, kinds

tests = [
    case("s1", False, ["S#..F", ".#.#.", "...#F"], "Without (0, 1) the fields get water at times 4 and 6. No other single dam gets the last field below that."),
    case("s2", False, ["F#S#F"], "Either dam opens the way to one field only, and the other one stays dry."),
    case("s3", False, ["S.F", "##.", "F.."], "The upper field gets water at time 2 and the lower one at time 6. Without (1, 0) the lower one gets it at time 2, so the last field has water at time 2."),
    case("h-no-dams", True, ["S..", "...", "..F"]),
    case("h-dams-in-vain", True, ["S.F", ".##", "###"]),
    case("h-tie", True, ["S..", "###", "F.."]),
    case("h-double-wall", True, ["S##F"]),
    case("h-shared-gate", True, ["..S..", "#####", "..F..", ".###.", "F...F"]),
    case("h-each-its-own-dam", True, ["F.....", "#####.", "S.....", "#####.", "F....."]),
    case("h-field-in-the-way", True, ["SF#F", ".#..", "...#"]),
    case("h-many-springs", True, ["S#F#S", ".#.#.", "#...#", "F###S"]),
]
for i, a in enumerate([(8, 9, 0.3, 1, 3), (10, 15, 0.3, 2, 4), (12, 12, 0.35, 2, 2), (60, 60, 0.38, 1, 6)]):
    tests.append(case(f"h-rand-{i}", True, rand(rng, *a)))
tests += [
    case("h-large-rooms", True, walls(rng, 200, 2, 3)),
    case("h-large-few-gaps", True, walls(rng, 200, 25, 1)),
    case("h-large-random", True, rand(rng, 200, 200, 0.36, 3, 6)),
    case("h-large-open", True, rand(rng, 200, 200, 0.1, 1, 6)),
]
(here / "tests.json").write_text(json.dumps(tests, separators=(",", ":")) + "\n")
print(kinds)
for t in tests:
    s = time.time(); mod.Solution().bestDam(*t["calls"][0]["args"]); print(t["id"], t["expected"][0], round(time.time() - s, 3), "s")
