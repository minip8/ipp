"""Regenerates tests.json deterministically from the Python reference solution, cross-checked on
small yards by listing every possible train and relaxing its distance to the goal until nothing changes."""
import json, random, importlib.util, pathlib

here = pathlib.Path(__file__).parent
spec = importlib.util.spec_from_file_location("solution", here / "solution.py")
mod = importlib.util.module_from_spec(spec); spec.loader.exec_module(mod)
SIDES = [(-1, 0), (1, 0), (0, -1), (0, 1)]


def brute(yard, train, goal):
    free = {(r, c) for r, row in enumerate(yard) for c, x in enumerate(row) if x == "."}
    trains = [(cell,) for cell in free]
    for _ in train[1:]:
        trains = [t + ((t[-1][0] + a, t[-1][1] + b),) for t in trains for a, b in SIDES
                  if (t[-1][0] + a, t[-1][1] + b) in free and (t[-1][0] + a, t[-1][1] + b) not in t]
    far = len(trains) + 1
    dist = {t: 0 if t[0] == tuple(goal) else far for t in trains}
    after = {t: [n for a, b in SIDES if (n := ((t[0][0] + a, t[0][1] + b),) + t[:-1]) in dist] for t in trains}
    for _ in range(far):
        changed = False
        for t in trains:
            best = min([dist[t]] + [dist[n] + 1 for n in after[t]])
            if best < dist[t]: dist[t] = best; changed = True
        if not changed: break
    d = dist[tuple(map(tuple, train))]
    return -1 if d >= far else d


def engine_only(yard, train, goal, leaving):
    """The usual wrong answers: search over the engine's cell, the starting train being walls for
    ever, or (leaving) until each car has left. Used to choose cases that tell them apart."""
    gone = {tuple(c): (len(train) - i if leaving else 10**9) for i, c in enumerate(train)}
    seen, level, moves = {tuple(train[0])}, [tuple(train[0])], 0
    while level:
        if tuple(goal) in level: return moves
        moves += 1; following = []
        for r, c in level:
            for a, b in SIDES:
                n = (r + a, c + b)
                if n not in seen and 0 <= n[0] < len(yard) and 0 <= n[1] < len(yard[0]) and yard[n[0]][n[1]] == "." and moves >= gone.get(n, 0):
                    seen.add(n); following.append(n)
        level = following
    return -1


def forgets_itself(yard, train, goal):
    """Another wrong answer: knows when each starting car leaves, not which cells the engine used since."""
    gone = {tuple(c): len(train) - i for i, c in enumerate(train)}
    level = {tuple(train[0])}
    for moves in range(100):
        if tuple(goal) in level: return moves
        level = {(r + a, c + b) for r, c in level for a, b in SIDES if 0 <= r + a < len(yard) and 0 <= c + b < len(yard[0])
                 and yard[r + a][c + b] == "." and moves + 1 >= gone.get((r + a, c + b), 0)}
    return -1


def case(id, hidden, yard, train, goal, explanation=None, check=True):
    got = mod.Solution().fewestMoves(list(yard), [list(c) for c in train], list(goal))
    if check: assert got == brute(yard, train, goal), id
    t = {"id": id, "hidden": hidden, "ctorArgs": [], "calls": [{"method": "fewestMoves", "args": [yard, train, goal]}], "expected": [got]}
    if explanation: t["explanation"] = explanation
    return t


def rand(rng, rows, cols, length, walls):
    for _ in range(1000):
        yard = ["".join("#" if rng.random() < walls else "." for _ in range(cols)) for _ in range(rows)]
        free = [(r, c) for r in range(rows) for c in range(cols) if yard[r][c] == "."]
        if len(free) <= length: continue
        train = [rng.choice(free)]
        for _ in range(length - 1):
            r, c = train[-1]
            on = [(r + a, c + b) for a, b in SIDES if (r + a, c + b) in free and (r + a, c + b) not in train]
            if not on: break
            train.append(rng.choice(on))
        if len(train) == length: return yard, [list(c) for c in train], list(rng.choice(free))
    raise AssertionError("no yard found")


def telling(rng, count, *shape):
    """Random yards where each of the three wrong searches gives a wrong answer, the longest answers first."""
    found = []
    for _ in range(4000):
        a = rand(rng, *shape)
        right = mod.Solution().fewestMoves(*a)
        wrong = (engine_only(*a, True), engine_only(*a, False), forgets_itself(*a))
        if right > 0 and right not in wrong: found.append((right, a))
    assert len(found) >= count, (shape, len(found))
    found.sort(key=lambda f: -f[0])
    return [a for _, a in found[:count]]


if __name__ == "__main__":
    rng = random.Random(5)
    tests = [
        case("s1", False, ["...", "..."], [[0, 1], [0, 0], [1, 0], [1, 1]], [1, 1], "The last car leaves the goal in the same move in which the engine enters it."),
        case("s2", False, ["....", "....", "...."], [[1, 2], [1, 1], [2, 1], [2, 0], [1, 0]], [2, 1],
             "The goal is two cells away, but the engine cannot enter it before the third move, when the last car leaves it. No three moves end there, so the engine goes round by [1, 3], [2, 3] and [2, 2]."),
        case("s3", False, ["...#.", "...#.", "...#."], [[0, 0], [0, 1], [0, 2]], [1, 4], "A wall separates the engine from the goal."),
        case("h-already-there", True, ["..", ".."], [[0, 0], [0, 1], [1, 1]], [0, 0]),
        case("h-stuck", True, ["...", "...", "..."], [[0, 0], [0, 1], [1, 1], [1, 0], [2, 0]], [2, 2]),
        case("h-corridor", True, ["." * 36], [[0, 7 - i] for i in range(8)], [0, 35]),
        case("h-corridor-behind", True, ["." * 12], [[0, 5], [0, 4], [0, 3]], [0, 0]),
        case("h-turn-round", True, ["....", ".##.", "...."], [[0, 0], [0, 1], [0, 2], [0, 3]], [0, 2]),
    ]
    n = 0
    for shape in [(5, 5, 6, 0.3), (6, 6, 8, 0.3)]:
        for a in telling(rng, 3, *shape):
            tests.append(case(f"h-blocked-{n}", True, *a)); n += 1
    for i, shape in enumerate([(4, 4, 3, 0.2), (5, 4, 5, 0.1), (2, 9, 6, 0.0), (3, 4, 5, 0.1), (3, 5, 8, 0.1)]):
        tests.append(case(f"h-rand-{i}", True, *rand(rng, *shape)))
    snake = [[2, 2], [2, 1], [2, 0], [1, 0], [1, 1], [1, 2], [1, 3], [1, 4]]
    tests.append(case("h-large", True, ["......"] * 6, snake, [1, 1], check=False))
    tests.append(case("h-large-walled-off", True, ["....#.", ".....#", "......", "......", "......", "......"], snake, [0, 5], check=False))
    (here / "tests.json").write_text(json.dumps(tests, separators=(",", ":")) + "\n")
    print(len(tests), "tests")
