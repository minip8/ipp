"""Regenerates tests.json deterministically from the Python reference solution, cross-checked
against a version that keeps a copy of all tarps per step and looks at every tarp for a query."""
import json, random, importlib.util, pathlib

here = pathlib.Path(__file__).parent
spec = importlib.util.spec_from_file_location("solution", here / "solution.py")
mod = importlib.util.module_from_spec(spec); spec.loader.exec_module(mod)


def brute(calls):
    history, out = [{}], []
    for method, *a in calls:
        now = history[-1]
        if method == "place":
            out.append(a[0] in now); history.append({**now, a[0]: a[1:]})
        elif method == "remove":
            left = {k: r for k, r in now.items() if k not in a[0]}
            out.append(len(now) - len(left))
            if len(left) < len(now): history.append(left)
        elif method == "covers":
            out.append(sum(r[0] <= a[0] < r[2] and r[1] <= a[1] < r[3] for r in now.values()))
        else:
            out.append(len(history) > 1)
            if len(history) > 1: history.pop()
    return out


def case(id, hidden, size, calls, explanation=None):
    o = mod.TarpPlan(*size)
    got = [getattr(o, m)(*[list(x) if isinstance(x, list) else x for x in a]) for m, *a in calls]
    assert got == brute(calls), id
    assert sum(c[0] != "covers" for c in calls) <= 1000 and sum(len(c[1]) for c in calls if c[0] == "remove") <= 2000, id
    t = {"id": id, "hidden": hidden, "ctorArgs": list(size), "calls": [{"method": m, "args": a} for m, *a in calls], "expected": got}
    if explanation: t["explanation"] = explanation
    return t


def rand(rng, size, n, ids, weights, batch):
    """weights: place, remove, covers, undo"""
    w, h = size
    names, calls = [f"t{i}" for i in range(ids)], []
    for kind in rng.choices(["place", "remove", "covers", "undo"], weights, k=n):
        if kind == "place":
            (x1, x2), (y1, y2) = (sorted(rng.randint(0, s) for _ in range(2)) for s in size)
            calls.append((kind, rng.choice(names), x1, y1, x2, y2))
        elif kind == "remove": calls.append((kind, [rng.choice(names) for _ in range(rng.randint(0, batch))]))
        elif kind == "covers": calls.append((kind, rng.randrange(w), rng.randrange(h)))
        else: calls.append((kind,))
    return calls


rng = random.Random(28)
U = ("undo",)
look = lambda w, h: [("covers", x, y) for y in range(h) for x in range(w)]
tests = [
    case("s1", False, (6, 4), [("place", "red", 0, 0, 3, 3), ("place", "blue", 2, 1, 6, 4), ("covers", 2, 2), ("covers", 3, 3),
                               ("place", "red", 4, 0, 6, 2), ("covers", 2, 2), ("remove", ["red", "blue"]), ("covers", 5, 1), U,
                               ("covers", 5, 1), U, ("covers", 2, 2)],
         "The remove of two tarps is one step, so one undo brings both back. The second undo takes back the move of red."),
    case("s2", False, (3, 3), [("place", "a", 0, 0, 2, 2), ("remove", ["b", "c"]), ("remove", ["a", "a", "b"]), U, ("covers", 1, 1), U, ("covers", 1, 1), U],
         "The first remove finds nothing and is not a step. The second takes away one tarp. The two undos take back that remove and the place, and then nothing is left to undo."),
    case("s3", False, (4, 4), [("place", "line", 1, 0, 1, 4), ("covers", 1, 1), ("place", "line", 1, 1, 2, 2), ("covers", 1, 1), ("covers", 2, 2), U, ("covers", 1, 1), ("remove", ["line"])],
         "The first tarp has no width and covers nothing, but it is replaced, brought back by the undo and removed like any other."),
    case("h-nothing", True, (1, 1), [U, ("remove", []), ("remove", ["x"]), ("covers", 0, 0), U]),
    case("h-one-square", True, (1, 1), [("place", "a", 0, 0, 1, 1), ("place", "b", 0, 0, 1, 1), ("covers", 0, 0), ("remove", ["a"]), ("covers", 0, 0), U, U, ("covers", 0, 0), U, U, ("covers", 0, 0)]),
    case("h-same-again", True, (2, 2), [("place", "a", 0, 0, 2, 2), ("place", "a", 0, 0, 2, 2), ("covers", 1, 1), U, ("covers", 1, 1), U, ("covers", 1, 1), U]),
    case("h-edges", True, (6, 5), [("place", "a", 1, 1, 4, 3), ("place", "b", 2, 2, 6, 5), ("place", "c", 2, 2, 3, 3)] + look(6, 5)),
    case("h-wide-and-high", True, (7, 2), [("place", "a", 5, 0, 7, 1), ("place", "b", 0, 1, 7, 2)] + look(7, 2)),
    case("h-step-after-undo", True, (3, 1), [("place", "a", 0, 0, 1, 1), ("place", "a", 1, 0, 2, 1), U, ("place", "a", 2, 0, 3, 1)] + look(3, 1) + [U] + look(3, 1) + [U] + look(3, 1) + [U]),
    case("h-move-many-times", True, (8, 1), [("place", "a", i, 0, i + 1, 1) for i in range(8)] + [c for i in range(7, -1, -1) for c in (("covers", i, 0), U, ("covers", i, 0))] + [U]),
]
for i, a in enumerate([((3, 3), 60, 3, (4, 2, 5, 3), 3), ((6, 4), 200, 6, (5, 2, 8, 3), 4), ((20, 30), 600, 30, (6, 1, 8, 2), 8), ((50, 50), 900, 200, (8, 1, 8, 2), 20), ((5, 5), 500, 4, (3, 3, 4, 4), 5)]):
    tests.append(case(f"h-rand-{i}", True, a[0], rand(rng, *a)))
full = [("place", f"t{i}", rng.randint(0, 5), rng.randint(0, 5), rng.randint(45, 50), rng.randint(45, 50)) for i in range(700)]
tests.append(case("h-large", True, (50, 50), full + rand(rng, (50, 50), 900, 700, (0, 0, 1, 0), 1) + [("remove", [f"t{i}" for i in range(0, 700, 2)])]
                  + rand(rng, (50, 50), 300, 700, (0, 0, 1, 0), 1) + [U] + rand(rng, (50, 50), 300, 700, (0, 0, 1, 0), 1)))
(here / "tests.json").write_text(json.dumps(tests, separators=(",", ":")) + "\n")
print(len(tests), "tests")
