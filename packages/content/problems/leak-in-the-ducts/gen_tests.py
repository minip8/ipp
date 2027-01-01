"""Regenerates tests.json. The expected answers come from a flood fill over the whole map; the Python
reference solution is then run through harness.py and must agree."""
import json, random, pathlib

here = pathlib.Path(__file__).parent
env = {}
exec((here / "solution.py").read_text() + "\n\n" + (here / "harness.py").read_text(), env)


def brute(ducts, start):
    todo, seen = [tuple(start)], {tuple(start)}
    for r, c in todo:
        if ducts[r][c] == "X": return [1, r, c]
        for cell in ((r - 1, c), (r + 1, c), (r, c - 1), (r, c + 1)):
            if 0 <= cell[0] < len(ducts) and 0 <= cell[1] < len(ducts[0]) and ducts[cell[0]][cell[1]] != "#" and cell not in seen:
                seen.add(cell); todo.append(cell)
    return [0, *start]


def case(id, hidden, ducts, start, explanation=None):
    assert ducts[start[0]][start[1]] != "#" and sum(row.count("X") for row in ducts) <= 1, id
    want = brute(ducts, start)
    assert env["DuctCheck"]().findLeak(ducts, start) == want, id
    t = {"id": id, "hidden": hidden, "ctorArgs": [], "calls": [{"method": "findLeak", "args": [ducts, start]}], "expected": [want]}
    if explanation: t["explanation"] = explanation
    return t


def rand(rng, rows, cols, blocked, leak=True):
    g = [["#" if rng.random() < blocked else "." for _ in range(cols)] for _ in range(rows)]
    (r, c), (lr, lc) = rng.sample([(r, c) for r in range(rows) for c in range(cols)], 2)
    g[r][c] = "."
    if leak: g[lr][lc] = "X"
    return ["".join(row) for row in g], [r, c]


def snake(n):
    """One corridor through the whole grid: full rows joined at alternating ends."""
    return ["." * n if r % 2 == 0 else ("#" * (n - 1) + "." if r % 4 == 1 else "." + "#" * (n - 1)) for r in range(n)]


rng = random.Random(23)
long = snake(19)
tests = [
    case("s1", False, ["..#X", ".#..", "...."], [0, 1], "The leak at row 0, column 3 can be reached through the bottom row, so the crawler ends there."),
    case("s2", False, ["...", "..#", ".#X"], [1, 1], "Blocked cells cut the leak off. The answer is false and the crawler is back at row 1, column 1."),
    case("s3", False, ["#X#", "..."], [0, 1], "The crawler starts on the leak and does not have to move."),
    case("h-one-cell", True, ["."], [0, 0]),
    case("h-walled-in", True, ["X#.", "##.", "..."], [0, 2]),
    case("h-no-leak-ring", True, ["...", ".#.", "..."], [2, 1]),
    case("h-dead-ends", True, ["#.#.#.#", ".......", "#.#.#.#", "###.###", "###X###"], [1, 0]),
    case("h-corridor", True, long[:-1] + [long[-1][:-1] + "X"], [0, 0]),
    case("h-corridor-no-leak", True, long, [18, 18]),
    case("h-open", True, ["." * 20] * 19 + ["." * 19 + "X"], [0, 0]),
    case("h-open-no-leak", True, ["." * 20] * 20, [10, 10]),
]
for i, (rows, cols, blocked, leak) in enumerate([(5, 7, 0.3, True), (1, 20, 0.05, True), (12, 12, 0.35, True), (20, 20, 0.3, True), (20, 20, 0.4, True), (20, 20, 0.25, False), (20, 13, 0.2, True)]):
    tests.append(case(f"h-rand-{i}", True, *rand(rng, rows, cols, blocked, leak)))
for _ in range(500): case("check", True, *rand(rng, rng.randint(1, 6), rng.randint(2, 6), rng.random() * 0.6, rng.random() < 0.8))
(here / "tests.json").write_text(json.dumps(tests, separators=(",", ":")) + "\n")
print(len(tests), "tests", [t["expected"][0][0] for t in tests])
