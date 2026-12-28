"""Regenerates tests.json deterministically from the Python reference solution, cross-checked
against rolling the marble second by second."""
import json, random, importlib.util, pathlib, time

here = pathlib.Path(__file__).parent
spec = importlib.util.spec_from_file_location("solution", here / "solution.py")
mod = importlib.util.module_from_spec(spec); spec.loader.exec_module(mod)

def brute(tray, start, tilts, end):
    free = {(r, c) for r, row in enumerate(tray) for c, ch in enumerate(row) if ch == "."}
    at, way, change = tuple(start), 0, dict(tilts)
    for t in range(end):
        way = change.get(t, way)
        to = {0: at, 1: (at[0] - 1, at[1]), 2: (at[0] + 1, at[1]), 3: (at[0], at[1] - 1), 4: (at[0], at[1] + 1)}[way]
        if to in free: at = to
    return list(at)


def case(id, hidden, tray, start, tilts, end, explanation=None):
    assert tray[start[0]][start[1]] == ".", id
    got = mod.Solution().restingCell(list(tray), list(start), [list(x) for x in tilts], end)
    if end <= 50000: assert got == brute(tray, start, tilts, end), id
    t = {"id": id, "hidden": hidden, "ctorArgs": [], "calls": [{"method": "restingCell", "args": [tray, start, tilts, end]}], "expected": [got]}
    if explanation: t["explanation"] = explanation
    return t


def rand(rng, R, C, blocks, n, span):
    """Changes up to about `span`, so with `end = span` some may come too late."""
    g = [["#" if rng.random() < blocks else "." for _ in range(C)] for _ in range(R)]
    r, c = rng.randrange(R), rng.randrange(C)
    g[r][c] = "."
    times = sorted(rng.sample(range(span + span // 10 + 1), n))
    return ["".join(row) for row in g], [r, c], [[t, rng.randrange(5)] for t in times], span


rng = random.Random(23)
for _ in range(4000):
    span = rng.randint(0, 30)
    a = rand(rng, rng.randint(1, 5), rng.randint(1, 5), rng.choice([0, 0.2, 0.4]), rng.randint(0, min(span + 1, 8)), span)
    assert mod.Solution().restingCell(*a) == brute(*a), a

big = 10**9
open_tray = ["." * 100] * 100
tests = [
    case("s1", False, ["....", ".#..", "...."], [0, 0], [[2, 4], [4, 2], [9, 3]], 10, "Right to (0, 2) by time 4, down to (2, 2) by time 6, still until time 9, then one cell to the left."),
    case("s2", False, ["..#.."], [0, 0], [[0, 4], [1000000, 0], [1000005, 3]], 1000006,
         "The marble rolls to (0, 1) in the first second and is held by the block. In the last second it rolls back."),
    case("s3", False, ["...", "..."], [1, 0], [[3, 1], [4, 4], [6, 2]], 5, "Up in the second from 3 to 4, right from 4 to 5. The change at time 6 comes after the end."),
    case("h-no-tilts", True, [".#"], [0, 0], [], big),
    case("h-end-zero", True, [".."], [0, 0], [[0, 4]], 0),
    case("h-change-at-end", True, ["..."], [0, 1], [[5, 4]], 5),
    case("h-boxed-in", True, ["###", "#.#", "###"], [1, 1], [[i, i % 5] for i in range(20)], 30),
    case("h-flat-in-the-middle", True, ["......"], [0, 0], [[1, 4], [3, 0], [100, 4], [101, 0]], big),
    case("h-same-way-twice", True, ["." * 10], [0, 0], [[0, 4], [3, 4], [5, 4]], 7),
    case("h-last-stretch-long", True, open_tray, [0, 0], [[0, 2], [big - 50, 4]], big),
]
for i, a in enumerate([(6, 6, 0.2, 12, 40), (10, 15, 0.15, 60, 400), (40, 30, 0.1, 500, 5000), (100, 100, 0.03, 2000, 50000)]):
    tests.append(case(f"h-rand-{i}", True, *rand(rng, *a)))
tests += [
    case("h-large", True, *rand(rng, 100, 100, 0.01, 10**4, big)),
    case("h-large-open", True, open_tray, [50, 0], [[i * 90000, 4 - i % 2] for i in range(10**4)], big),
]
(here / "tests.json").write_text(json.dumps(tests, separators=(",", ":")) + "\n")
for t in tests:
    s = time.time(); mod.Solution().restingCell(*t["calls"][0]["args"]); print(t["id"], t["expected"][0], round(time.time() - s, 3), "s")
