"""Regenerates tests.json deterministically from the Python reference solution, cross-checked
against a sheet that computes on every read and finds cycles by removing cells without inputs."""
import json, random, importlib.util, pathlib

here = pathlib.Path(__file__).parent
spec = importlib.util.spec_from_file_location("solution", here / "solution.py")
mod = importlib.util.module_from_spec(spec); spec.loader.exec_module(mod)


class Model:
    def __init__(self):
        self.cells = {}

    def setNumber(self, cell, value):
        self.cells[cell] = [str(value)]

    def setFormula(self, cell, terms):
        new = {**self.cells, cell: terms}
        left = {c: {t for t in ts if t[0].isalpha()} for c, ts in new.items()}
        for _ in range(2 * len(new) + 1):
            left = {c: {t for t in ts if t in left} for c, ts in left.items() if ts}
        if left: return False
        self.cells = new
        return True

    def get(self, cell):
        return sum(self.get(t) if t[0].isalpha() else int(t) for t in self.cells.get(cell, []))


def run(cls, ops):
    o, out = cls(), []
    for m, *a in ops:
        out.append(getattr(o, m)(*a))
        assert m == "get" or all(abs(v) <= 10**15 for v in getattr(o, "values", {}).values())
    return out


def case(id, hidden, ops, explanation=None, check=True):
    got = run(mod.Sheet, ops)
    if check: assert got == run(Model, ops), id
    t = {"id": id, "hidden": hidden, "ctorArgs": [], "calls": [{"method": m, "args": a} for m, *a in ops], "expected": got}
    if explanation: t["explanation"] = explanation
    return t


N, F, G = "setNumber", "setFormula", "get"


def rand(rng, n, size, terms, formulas=0.35):
    """Mostly refers to earlier cells, so that both good and circular formulas are common."""
    names, ops = [f"{'ABC'[i % 3]}{i // 3 + 1}" for i in range(size)], []
    for _ in range(n):
        x, i = rng.random(), rng.randrange(size)
        if x < formulas:
            pool = names[:i] if i and rng.random() < 0.85 else names
            ops.append([F, names[i], [rng.choice(pool) if rng.random() < 0.8 else str(rng.randint(-20, 20)) for _ in range(rng.randint(1, terms))]])
        elif x < 0.55: ops.append([N, names[i], rng.randint(-100, 100)])
        else: ops.append([G, names[i]])
    return ops


rng = random.Random(23)
tests = [
    case("s1", False, [[N, "A1", 5], [F, "B1", ["A1", "A1", "3"]], [G, "B1"], [F, "C1", ["B1", "A1"]], [N, "A1", 1], [G, "C1"], [F, "A1", ["C1"]], [G, "A1"]],
         "B1 is 5 + 5 + 3 = 13. With A1 = 1, B1 is 5 and C1 is 6. A1 may not depend on C1, so it stays 1."),
    case("s2", False, [[G, "Z9"], [F, "A1", ["A1"]], [F, "A1", ["B1", "-4"]], [G, "A1"], [N, "B1", 10], [G, "A1"]],
         "Cells start at 0. A cell cannot refer to itself. A1 follows B1 even though B1 had never been set."),
    case("s3", False, [[F, "A1", ["B1"]], [F, "B1", ["A1"]], [N, "A1", 2], [F, "B1", ["A1", "1"]], [G, "B1"], [F, "A1", ["7", "B1"]], [G, "A1"]],
         "Once A1 is a number again it no longer depends on B1, so B1 may refer to it. Then A1 may not refer to B1."),
    case("h-refused-keeps-old", True, [[N, "D1", 3], [F, "A1", ["D1"]], [F, "B1", ["A1"]], [F, "A1", ["D1", "B1"]], [N, "D1", 4], [G, "A1"], [G, "B1"], [F, "D1", ["B1"]], [N, "D1", 5], [G, "B1"]]),
    case("h-old-inputs-forgotten", True, [[N, "A1", 1], [N, "A2", 2], [F, "B1", ["A1"]], [F, "B1", ["A2"]], [N, "A1", 50], [G, "B1"], [F, "A1", ["B1"]], [G, "A1"], [N, "A2", 9], [G, "A1"], [F, "A2", ["A1"]]]),
    case("h-diamond", True, [[F, "B1", ["A1", "1"]], [F, "C1", ["A1", "2"]], [F, "D1", ["B1", "C1", "A1"]], [F, "E1", ["D1", "B1"]], [N, "A1", 10], [G, "D1"], [G, "E1"], [F, "A1", ["E1"]], [G, "E1"]]),
    case("h-drop-one-of-two", True, [[N, "A1", 4], [F, "B1", ["A1", "A1"]], [F, "B1", ["A1"]], [N, "A1", 5], [G, "B1"], [F, "B1", ["8"]], [N, "A1", 6], [G, "B1"], [F, "A1", ["B1", "B1"]], [G, "A1"]]),
    case("h-big-numbers", True, [[N, "A1", 10**9], [F, "B1", ["A1"] * 100], [F, "C1", ["B1"] * 100], [G, "C1"], [N, "A1", -10**9], [G, "C1"], [F, "D1", ["-1000000000", "1000000000", "C1"]], [G, "D1"]]),
    case("h-long-cycle", True, [[F, f"A{i + 1}", [f"A{i}"]] for i in range(1, 300)] + [[F, "A1", ["A300"]], [N, "A1", 6], [G, "A300"], [N, "A150", 1], [F, "A1", ["A300"]], [G, "A1"], [N, "A150", 2], [G, "A149"], [G, "A1"]]),
]
for i, a in enumerate([(40, 5, 2), (300, 12, 3), (700, 30, 3), (1000, 45, 2)]):
    tests.append(case(f"h-rand-{i}", True, rand(rng, *a)))
layers = [x for i in range(1, 46) for x in ([F, f"B{i}", [f"A{i}"]], [F, f"C{i}", [f"A{i}"]], [F, f"A{i + 1}", [f"B{i}", f"C{i}"]])]
tests.append(case("h-shared-inputs", True, layers + [x for v in (1, 2, -3) for x in ([N, "A1", v], [G, "A46"])] + [[F, "A1", ["A46"]], [G, "B45"]], check=False))
wide = [[F, f"{c}{i}", ["A1", f"A{i}", str(i)]] for c in "BCD" for i in range(1, 301)]
edits = [x for i in range(1, 601) for x in ([N, f"A{i % 300 + 1}", i], [G, f"{'BCD'[i % 3]}{i % 300 + 1}"], [G, f"D{i % 7 + 1}"])]
tests.append(case("h-large", True, wide + edits))
(here / "tests.json").write_text(json.dumps(tests, separators=(",", ":")) + "\n")
print(len(tests), "tests")
