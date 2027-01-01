"""Regenerates tests.json deterministically from the Python reference solution, cross-checked
against rounds over whole texts whose totals are added up anew each time and, where nothing can be
forgotten, against a list of every possible text."""
import json, random, importlib.util, itertools, pathlib

here = pathlib.Path(__file__).parent
spec = importlib.util.spec_from_file_location("solution", here / "solution.py")
mod = importlib.util.module_from_spec(spec); spec.loader.exec_module(mod)

def total(cost, text):
    steps = [cost[a][b] for a, b in zip(text, text[1:])]
    return None if -1 in steps else sum(steps)


def brute(cost, start, end, width, rounds):
    drafts, done = [(start,)], []
    for _ in range(rounds):
        new = [d + (w,) for d in drafts for w in range(len(cost)) if total(cost, d + (w,)) is not None]
        new.sort(key=lambda t: (total(cost, t), t))
        done += [t for t in new[:width] if t[-1] == end]
        drafts = [t for t in new[:width] if t[-1] != end]
    done.sort(key=lambda t: (total(cost, t), t))
    return [[total(cost, t), *t] for t in done[:width]]


def every_text(cost, start, end, width, rounds):
    middle = [w for w in range(len(cost)) if w != end]
    texts = [(start, *m, end) for k in range(rounds) for m in itertools.product(middle, repeat=k)]
    return sorted([total(cost, t), *t] for t in texts if total(cost, t) is not None)[:width]


def case(id, hidden, cost, start, end, width, rounds, explanation=None):
    n = len(cost)
    assert 2 <= n <= 100 and all(len(r) == n and all(-1 <= c <= 10**6 for c in r) for r in cost), id
    assert 0 <= start < n and 0 <= end < n and start != end and 1 <= width <= 50 and 1 <= rounds <= 50, id
    got = mod.Solution().bestFortunes([list(r) for r in cost], start, end, width, rounds)
    if n * width * rounds <= 20000: assert got == brute(cost, start, end, width, rounds), id
    if n ** rounds <= width: assert got == every_text(cost, start, end, width, rounds), id
    t = {"id": id, "hidden": hidden, "ctorArgs": [], "calls": [{"method": "bestFortunes", "args": [cost, start, end, width, rounds]}], "expected": [got]}
    if explanation: t["explanation"] = explanation
    return t


def rand(rng, n, most, gaps, ending=None):
    """`gaps` is the share of steps that are impossible; `ending` a cost range for the step to word 1."""
    cost = [[-1 if rng.random() < gaps else rng.randint(0, most) for _ in range(n)] for _ in range(n)]
    if ending:
        for row in cost: row[1] = rng.randint(*ending)
    return cost


X = -1
rng = random.Random(405)
for _ in range(3000):  # many small inputs, not stored
    n = rng.randint(2, 5); s, e = rng.sample(range(n), 2)
    case("check", True, rand(rng, n, rng.choice([1, 3, 9]), rng.choice([0, 0.3, 0.6])), s, e, rng.choice([1, 2, 3, 6, 30]), rng.randint(1, 5))

tests = [
    case("s1", False, [[X, X, 1, 2, 3], [X] * 5, [X, 9, X, 2, X], [X, 4, X, X, X], [X, 0, X, X, X]], 0, 1, 2, 3,
         "0 3 1 is finished in round 2 and 0 2 3 1 in round 3, as in the table."),
    case("s2", False, [[X, X, X], [5, 1, X], [9, 1, X]], 2, 0, 2, 3,
         "2 0 (total 9) is finished in round 1, 2 1 0 (6) in round 2 and 2 1 1 0 (7) in round 3. The two best are returned. The draft 2 1 1 1 is thrown away."),
    case("s3", False, [[X, X, 4, 4], [X, X, X, X], [X, 3, X, X], [X, 1, X, X]], 0, 1, 1, 5,
         "After round 1 the drafts 0 2 and 0 3 both have a total of 4. Only 0 2 is kept, because 2 is the smaller word. No draft is left after round 2."),
    case("h-nothing-finished", True, [[0, X, 1], [X, X, X], [2, X, 3]], 0, 1, 3, 6),
    case("h-dead-start", True, [[X, X], [0, 0]], 0, 1, 5, 5),
    case("h-end-only", True, [[X, 0], [0, 0]], 0, 1, 50, 50),
    case("h-too-few-rounds", True, [[X, X, 1], [X, X, X], [X, 1, 0]], 0, 1, 4, 1),
    case("h-all-zero", True, [[0] * 4 for _ in range(4)], 1, 3, 7, 6),
    case("h-end-has-a-row", True, [[X, 1, 2], [0, 0, 0], [X, 1, 1]], 0, 1, 3, 8),
    case("h-late-is-cheap", True, [[X, 50, 0, X], [X] * 4, [X, 40, X, 0], [X, 1, 0, X]], 0, 1, 2, 12),
    case("h-costly", True, [[10**6] * 3 for _ in range(3)], 2, 0, 2, 50),
    case("h-keeps-all", True, rand(rng, 3, 9, 0.1), 2, 1, 27, 3),
    case("h-ties", True, rand(rng, 8, 1, 0.2), 5, 2, 10, 8),
    case("h-rand-0", True, rand(rng, 6, 20, 0.3), 4, 1, 3, 10),
    case("h-rand-1", True, rand(rng, 15, 100, 0.5, (0, 60)), 0, 1, 12, 12),
    case("h-rand-2", True, rand(rng, 30, 30, 0.8, (0, 60)), 0, 1, 25, 20),
    case("h-wide-ties", True, rand(rng, 40, 2, 0.1, (0, 2)), 3, 1, 50, 30),
    case("h-large", True, rand(rng, 100, 999, 0.1, (5, 40)), 0, 1, 50, 50),
]
(here / "tests.json").write_text(json.dumps(tests, separators=(",", ":")) + "\n")
print(len(tests), "tests")
