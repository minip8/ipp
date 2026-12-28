"""Regenerates tests.json deterministically from the Python reference solution, cross-checked
against a scan of a flat list of cells with a pairwise comparison sort."""
import json, random, importlib.util, pathlib
from functools import cmp_to_key

here = pathlib.Path(__file__).parent
spec = importlib.util.spec_from_file_location("solution", here / "solution.py")
mod = importlib.util.module_from_spec(spec); spec.loader.exec_module(mod)


class Model:
    def __init__(self, columns):
        self.writes = []

    def set(self, row, column, value):
        self.writes.append((row, column, value))

    def select(self, conditions, by, descending):
        cells, ids = {}, []
        for r, c, v in self.writes:
            cells[r, c] = v
            if r not in ids: ids.append(r)
        cell = lambda r, c: cells.get((r, c), "")

        def ok(r):
            for c, op, v in conditions:
                x = cell(r, c)
                if (op == "=" and x != v) or (op == "!=" and x == v) or (op == "<" and x >= v) or (op == ">" and x <= v): return False
            return True

        def order(a, b):
            x, y = cell(a, by), cell(b, by)
            if x == y: return a - b
            return -1 if (x > y) == descending else 1
        return sorted(filter(ok, ids), key=cmp_to_key(order))


def run(cls, columns, ops):
    o = cls(list(columns))
    return [getattr(o, m)(*a) for m, *a in ops]


def case(id, hidden, columns, ops, explanation=None, check=True):
    got = run(mod.Table, columns, ops)
    if check: assert got == run(Model, columns, ops), id
    t = {"id": id, "hidden": hidden, "ctorArgs": [columns], "calls": [{"method": m, "args": a} for m, *a in ops], "expected": got}
    if explanation: t["explanation"] = explanation
    return t


S, Q = "set", "select"


def rand(rng, n, cols, ids, values, share):
    ops = []
    for _ in range(n):
        if rng.random() < share:
            conds = [[rng.choice(cols), rng.choice(["=", "!=", "<", ">"]), rng.choice(values)] for _ in range(rng.choice([0, 1, 1, 2, 2, 3]))]
            ops.append([Q, conds, rng.choice(cols), rng.random() < 0.5])
        else:
            ops.append([S, rng.randrange(ids), rng.choice(cols), rng.choice(values)])
    return cols, ops


rng = random.Random(21)
tests = [
    case("s1", False, ["city", "team"], [[S, 7, "city", "oslo"], [S, 3, "city", "rome"], [S, 5, "city", "oslo"], [S, 5, "team", "red"],
         [Q, [["city", "=", "oslo"]], "team", False], [Q, [], "city", True], [S, 7, "city", "rome"], [Q, [["city", "=", "oslo"]], "team", False]],
         "Row 7 has no team, and the empty string comes before \"red\". In descending order by city, rows 5 and 7 are equal and stay in order of id."),
    case("s2", False, ["price"], [[S, 1, "price", "10"], [S, 2, "price", "9"], [S, 3, "price", "100"], [Q, [], "price", False], [Q, [["price", "<", "9"], ["price", "!=", "10"]], "price", False]],
         "As strings, \"10\" < \"100\" < \"9\". Rows 1 and 3 are less than \"9\", and row 1 is excluded by the second condition."),
    case("s3", False, ["a", "b"], [[Q, [], "a", False], [S, 4, "a", "x"], [Q, [["b", "=", ""]], "a", True], [Q, [["b", "<", "a"]], "a", True], [S, 4, "a", ""], [Q, [], "b", False]],
         "No rows at first. Row 4 has an empty \"b\", which equals \"\" and is less than \"a\". Writing an empty value does not remove the row."),
    case("h-ties-both-ways", True, ["k", "v"], [[S, i, "k", "z" if i % 2 else "y"] for i in (9, 2, 7, 4, 1, 8)] + [[Q, [], "k", d] for d in (False, True)] + [[Q, [], "v", d] for d in (False, True)]),
    case("h-overwrite", True, ["a"], [x for v in ("p", "q", "p", "p", "r") for x in ([S, 1, "a", v], [Q, [["a", "=", "p"]], "a", False], [Q, [["a", "=", "q"]], "a", False], [Q, [["a", "!=", "p"]], "a", False])]),
    case("h-contradiction", True, ["a", "b"], [[S, 1, "a", "m"], [S, 2, "a", "n"], [Q, [["a", "=", "m"], ["a", "=", "n"]], "b", False], [Q, [["a", ">", "m"], ["a", "<", "n"]], "b", False], [Q, [["a", ">", "l"], ["a", "<", "n"]], "b", False], [Q, [["a", "=", "none"]], "a", True]]),
    case("h-prefix", True, ["w"], [[S, i, "w", w] for i, w in enumerate(["ab", "a", "", "abc", "b", "0", "aa"])] + [[Q, [["w", ">", "a"]], "w", False], [Q, [["w", "<", "ab"]], "w", True], [Q, [["w", ">", ""]], "w", True]]),
    case("h-id-order", True, ["w"], [[S, i, "w", "same"] for i in (10**9, 10, 9, 100, 0)] + [[Q, [["w", "=", "same"]], "w", True]]),
]
vals = ["", "a", "b", "c", "aa", "ab", "10", "9"]
for i, a in enumerate([(40, ["x"], 5, vals[:4], .4), (200, ["x", "y"], 12, vals, .4), (600, ["x", "y", "z"], 25, vals, .3), (900, ["x", "y", "z", "w"], 60, vals[:3], .15)]):
    tests.append(case(f"h-rand-{i}", True, *rand(rng, *a)))
word = lambda: "".join(rng.choices("abcdefgh", k=rng.randint(1, 5)))
words = [word() for _ in range(900)]
ops = [[S, i * 7, "k", rng.choice(words)] for i in range(1700)]
for _ in range(900):
    ops += [[Q, [["k", "=", rng.choice(words)], ["n", "!=", "x"]], "n", rng.random() < 0.5]]
    ops += [[S, 7 * rng.randrange(1700), rng.choice(["k", "n"]), rng.choice(words)]]
tests.append(case("h-large", True, ["k", "n"], ops, check=False))
(here / "tests.json").write_text(json.dumps(tests, separators=(",", ":")) + "\n")
print(len(tests), "tests")
