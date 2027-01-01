"""Regenerates tests.json deterministically from the Python reference solution, cross-checked
against a plain list that is filled on every writeAll."""
import json, random, importlib.util, pathlib

here = pathlib.Path(__file__).parent
spec = importlib.util.spec_from_file_location("solution", here / "solution.py")
mod = importlib.util.module_from_spec(spec); spec.loader.exec_module(mod)

NAMES = {"r": "read", "w": "write", "a": "writeAll"}


def brute(n, ops):
    shown, out = [0] * n, []
    for op, *args in ops:
        if op == "r":
            out.append(shown[args[0]]); continue
        if op == "w": shown[args[0]] = args[1]
        else: shown = [args[0] for _ in shown]
        out.append(None)
    return out


def case(id, hidden, n, ops, explanation=None):
    assert 1 <= n <= 2 * 10**6 and len(ops) <= 10**5, id
    for op, *args in ops:
        assert op == "a" or 0 <= args[0] < n, id
        assert op == "r" or abs(args[-1]) <= 10**9, id
    o = mod.ShelfLabels(n)
    got = [getattr(o, NAMES[op])(*args) for op, *args in ops]
    if n <= 2000: assert got == brute(n, ops), id
    t = {"id": id, "hidden": hidden, "ctorArgs": [n], "calls": [{"method": NAMES[op], "args": args} for op, *args in ops], "expected": got}
    if explanation: t["explanation"] = explanation
    return t


def rand(rng, n, count, p_write, p_all, top):
    ops = []
    for _ in range(count):
        p = rng.random()
        if p < p_all: ops.append(("a", rng.randint(-top, top)))
        elif p < p_all + p_write: ops.append(("w", rng.randrange(n), rng.randint(-top, top)))
        else: ops.append(("r", rng.randrange(n)))
    return n, ops


rng = random.Random(21)
B = 10**9
tests = [
    case("s1", False, 4, [("w", 2, 350), ("r", 2), ("r", 0), ("a", 199), ("r", 2), ("w", 0, 120), ("r", 0), ("r", 3)],
         "Writing 199 everywhere replaces the 350 on label 2. Label 0 is changed after that, and label 3 is not."),
    case("s2", False, 2, [("a", 5), ("w", 1, 8), ("a", 5), ("r", 1), ("r", 0)],
         "The second writeAll has the same number as the first, and it still replaces the 8 on label 1."),
    case("s3", False, 3, [("r", 1), ("w", 1, 7), ("w", 1, -7), ("a", 0), ("w", 2, 4), ("r", 1), ("r", 2)],
         "Labels start at 0. Label 1 was last changed by writeAll(0), and label 2 by write(2, 4)."),
    case("h-one-label", True, 1, [("r", 0), ("a", 3), ("r", 0), ("w", 0, 4), ("r", 0), ("a", 3), ("r", 0), ("w", 0, 0), ("r", 0)]),
    case("h-write-same-as-all", True, 3, [("a", 6), ("w", 0, 6), ("a", 9), ("r", 0), ("w", 0, 6), ("r", 0), ("r", 1)]),
    case("h-all-twice", True, 3, [("w", 0, 1), ("a", 2), ("a", 3), ("r", 0), ("r", 1), ("w", 1, 2), ("a", 4), ("a", 2), ("r", 1)]),
    case("h-extremes", True, 2, [("w", 0, -B), ("r", 0), ("a", B), ("r", 0), ("w", 1, B), ("a", -B), ("r", 1), ("w", 1, -1), ("r", 1), ("r", 0)]),
    case("h-no-writes", True, 2 * 10**6, [("r", 0), ("r", 2 * 10**6 - 1), ("w", 2 * 10**6 - 1, 1), ("r", 2 * 10**6 - 1)]),
]
for i, a in enumerate([(3, 30, 0.4, 0.2, 5), (5, 120, 0.4, 0.1, 9), (40, 400, 0.5, 0.02, 100), (4, 400, 0.3, 0.3, 3), (2000, 500, 0.5, 0.01, B)]):
    tests.append(case(f"h-rand-{i}", True, *rand(rng, *a)))
tests.append(case("h-large", True, *rand(rng, 2 * 10**6, 3400, 0.05, 0.9, 999)))
(here / "tests.json").write_text(json.dumps(tests, separators=(",", ":")) + "\n")
print(len(tests), "tests")
