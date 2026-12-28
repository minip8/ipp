"""Regenerates tests.json deterministically from the Python reference solution, cross-checked
against walking every route on small maps."""
import json, random, importlib.util, pathlib, time

here = pathlib.Path(__file__).parent
spec = importlib.util.spec_from_file_location("solution", here / "solution.py")
mod = importlib.util.module_from_spec(spec); spec.loader.exec_module(mod)

def brute(sea):
    at = {ch: (r, c) for r, row in enumerate(sea) for c, ch in enumerate(row)}
    free = {(r, c) for r, row in enumerate(sea) for c, ch in enumerate(row) if ch != "#"}
    y, x = at["R"]
    best = (-1, 1)

    def walk(p, seen, safety):
        nonlocal best
        safety = min(safety, abs(p[0] - y) + abs(p[1] - x))
        if p == at["B"]:
            best = max(best, (safety, -len(seen)))
            return
        for q in ((p[0] + 1, p[1]), (p[0] - 1, p[1]), (p[0], p[1] + 1), (p[0], p[1] - 1)):
            if q in free and q not in seen: walk(q, seen | {q}, safety)

    walk(at["A"], frozenset(), 10**9)
    return [best[0], -best[1]]


def case(id, hidden, sea, explanation=None):
    assert all("".join(sea).count(ch) == 1 for ch in "ABR") and len({len(row) for row in sea}) == 1, id
    got = mod.Solution().safestRoute(list(sea))
    if len(sea) * len(sea[0]) <= 20: assert got == brute(sea), id
    t = {"id": id, "hidden": hidden, "ctorArgs": [], "calls": [{"method": "safestRoute", "args": [sea]}], "expected": [got]}
    if explanation: t["explanation"] = explanation
    return t


def rand(rng, R, C, land, at=None):
    g = [["#" if rng.random() < land else "." for _ in range(C)] for _ in range(R)]
    cells = at or rng.sample([(r, c) for r in range(R) for c in range(C)], 3)
    for ch, (r, c) in zip("ABR", cells): g[r][c] = ch
    return ["".join(row) for row in g]


rng = random.Random(21)
for _ in range(1500):
    R, C = rng.choice([(1, 5), (2, 4), (3, 3), (3, 4), (4, 4), (3, 5)])
    g = rand(rng, R, C, rng.choice([0, 0.15, 0.3]))
    assert mod.Solution().safestRoute(g) == brute(g), g

snake = [("." * 150 if r % 2 == 0 else "#" * 149 + "." if r % 4 == 1 else "." + "#" * 149) for r in range(149)]
snake[0] = "A" + snake[0][1:]; snake[148] = snake[148][:-1] + "B"; snake[74] = snake[74][:75] + "R" + snake[74][76:]
tests = [
    case("s1", False, ["A.R.B", ".....", ".#...", "....."], "A itself is at distance 2. Rows 0 and 1 come closer than that in the middle, and row 2 is blocked by land, so the boat goes down three, right four and up three."),
    case("s2", False, ["ARB"], "The only route passes the radar's own cell."),
    case("s3", False, ["A#.", "##.", "RB."], "Land cuts the start off."),
    case("h-neighbours", True, ["AB", ".R"]),
    case("h-detour-in-vain", True, ["........", ".######.", "A......B", "R......."]),
    case("h-late-narrow", True, [".........", ".#######.", "A........", "########.", "R........", "########.", "B........"]),
    case("h-start-close", True, [".......", ".AR...B", "......."]),
    case("h-radar-behind-land", True, ["A.....B", "#######", "...R..."]),
    case("h-through-the-gate", True, ["A..#...", "...#...", "...R...", "...#...", "...#..B"]),
]
for i, (R, C, p) in enumerate([(6, 8, 0.2), (12, 12, 0.2), (30, 40, 0.3), (60, 60, 0.35)]):
    tests.append(case(f"h-rand-{i}", True, rand(rng, R, C, p, [(0, 0), (R - 1, C - 1), (R // 2, C // 2)])))
tests += [
    case("h-large-open", True, rand(rng, 150, 150, 0, [(75, 0), (75, 149), (75, 75)])),
    case("h-large-land", True, rand(rng, 150, 150, 0.25, [(0, 75), (149, 70), (74, 71)])),
    case("h-large-snake", True, snake),
]
(here / "tests.json").write_text(json.dumps(tests, separators=(",", ":")) + "\n")
for t in tests:
    s = time.time(); mod.Solution().safestRoute(*t["calls"][0]["args"]); print(t["id"], t["expected"][0], round(time.time() - s, 3), "s")
