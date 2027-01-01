"""Regenerates tests.json deterministically from the Python reference solution, cross-checked
against comparing the notes at every index."""
import json, random, importlib.util, pathlib

here = pathlib.Path(__file__).parent
spec = importlib.util.spec_from_file_location("solution", here / "solution.py")
mod = importlib.util.module_from_spec(spec); spec.loader.exec_module(mod)

def fits(a, b, step):
    return a < b if step == 1 else a > b if step == -1 else a == b


def brute(notes, hum):
    return sum(all(fits(notes[i + j], notes[i + j + 1], step) for j, step in enumerate(hum))
               for i in range(len(notes) - len(hum)))


def case(id, hidden, notes, hum, explanation=None, expected=None):
    assert 1 <= len(notes) <= 10**5 and all(1 <= x <= 10**9 for x in notes), id
    assert 1 <= len(hum) <= 10**5 and set(hum) <= {-1, 0, 1}, id
    got = mod.Solution().countPlaces(list(notes), list(hum))
    if expected is None: expected = brute(notes, hum)
    assert got == expected, id
    t = {"id": id, "hidden": hidden, "ctorArgs": [], "calls": [{"method": "countPlaces", "args": [notes, hum]}], "expected": [got]}
    if explanation: t["explanation"] = explanation
    return t


def steps(notes):
    return [(b > a) - (b < a) for a, b in zip(notes, notes[1:])]


rng = random.Random(1203)
tests = [
    case("s1", False, [5, 5, 7, 4, 4, 6, 3, 3], [0, 1, -1], "It fits at index 0 (5, 5, 7, 4) and at index 3 (4, 4, 6, 3)."),
    case("s2", False, [1, 2, 4, 8, 9], [1, 1], "1, 2, 4 and 2, 4, 8 and 4, 8, 9 all go up twice. Places may overlap."),
    case("s3", False, [3, 9, 9, 2], [1, -1], "The piece goes up, stays the same and goes down. It never goes down right after going up."),
    case("h-one-note", True, [7], [0]),
    case("h-too-long", True, [1, 2, 3], [1, 1, 1]),
    case("h-whole", True, [10**9, 1, 1, 10**9], [-1, 0, 1]),
    case("h-sign", True, [5, 4, 3, 2, 3, 2, 1], [1]),
    case("h-partial-restart", True, [1, 2, 1, 2, 1, 2, 2, 1, 2, 1, 2, 2], [1, -1, 1, 0]),
    case("h-zigzag", True, [1, 2] * 300, [1, -1, 1, -1, 1]),
]
for _ in range(3000):
    top = rng.choice([2, 3, 10])
    case("check", True, [rng.randint(1, top) for _ in range(rng.randint(1, 25))], [rng.choice([-1, 0, 1]) for _ in range(rng.randint(1, 5))])
for _ in range(500):
    block = [rng.randint(1, 3) for _ in range(rng.randint(1, 4))]
    notes = (block * 20)[:rng.randint(8, 40)]
    at = rng.randint(0, 3)
    case("check-repeating", True, notes, steps(notes)[at:at + rng.randint(1, 12)] or [0])
tests.append(case("h-rand-small", True, [rng.randint(1, 3) for _ in range(500)], [0, 1]))
tests.append(case("h-rand-wide", True, [rng.randint(1, 10**9) for _ in range(2000)], [1, -1, -1, 1]))
motif = [rng.randint(1, 9) for _ in range(40)]
tests.append(case("h-motif", True, motif * 50, steps(motif * 3)[5:90]))
# One note held throughout: a comparison at every index only fails at the very end of the hum.
tests.append(case("h-held-all", True, [5] * 16000, [0] * 6000, expected=10000))
tests.append(case("h-held-then-up", True, [5] * 41999 + [6], [0] * 16000 + [1], expected=1))
(here / "tests.json").write_text(json.dumps(tests, separators=(",", ":")) + "\n")
print(len(tests), "tests")
