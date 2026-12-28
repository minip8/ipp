"""Regenerates tests.json deterministically from the Python reference solution, cross-checked
against a model that keeps a full copy of the drawing for every step."""
import json, random, importlib.util, pathlib

here = pathlib.Path(__file__).parent
spec = importlib.util.spec_from_file_location("solution", here / "solution.py")
mod = importlib.util.module_from_spec(spec); spec.loader.exec_module(mod)


class Model:
    def __init__(self):
        self.states, self.at, self.now, self.dirty = [{}], 0, {}, False

    def apply(self, layer, prop, value):
        self.now = {**self.now, (layer, prop): value}
        self.dirty = True
        self.states = self.states[:self.at + 1]

    def commit(self):
        if not self.dirty: return False
        self.states.append(self.now); self.at += 1; self.dirty = False
        return True

    def _go(self, i):
        if not 0 <= i < len(self.states): return False
        self.at, self.now = i, self.states[i]
        return True

    def undo(self):
        self.commit()
        return self._go(self.at - 1)

    def redo(self):
        return self._go(self.at + 1)

    def describe(self, layer):
        return [f"{p}={v}" for (l, p), v in sorted(self.now.items()) if l == layer]

    def layerCount(self):
        return len({l for l, _ in self.now})


def run(cls, ops):
    o = cls()
    return [getattr(o, m)(*a) for m, *a in ops]


def case(id, hidden, ops, explanation=None):
    got = run(mod.Canvas, ops)
    if len(ops) <= 1000: assert got == run(Model, ops), id
    t = {"id": id, "hidden": hidden, "ctorArgs": [], "calls": [{"method": m, "args": a} for m, *a in ops], "expected": got}
    if explanation: t["explanation"] = explanation
    return t


A, C, U, R, N = "apply", ["commit"], ["undo"], ["redo"], ["layerCount"]
D = lambda layer: ["describe", layer]


def rand(rng, n, layers, props, weights):
    ops = []
    for m in rng.choices(["apply", "commit", "undo", "redo", "describe", "layerCount"], weights, k=n):
        if m == "apply": ops.append([m, rng.choice(layers), rng.choice(props), rng.randint(0, 20)])
        elif m == "describe": ops.append([m, rng.choice(layers)])
        else: ops.append([m])
    return ops


rng = random.Random(81)
tests = [
    case("s1", False, [[A, "sky", "width", 10], C, [A, "sky", "width", 20], [A, "sky", "width", 30], [A, "sun", "size", 5], N, U, D("sky"), N, R, D("sky")],
         "The second batch has three edits. One undo brings the width back to 10 and removes the layer \"sun\"; redo brings back 30 and \"sun\"."),
    case("s2", False, [U, R, C, [A, "a", "x", 0], U, D("a"), N, U, R, D("a"), R],
         "At first there is nothing to undo, redo or commit. Undoing the only edit removes the layer. A second redo has nothing left."),
    case("s3", False, [[A, "a", "x", 1], C, [A, "a", "y", 2], C, U, C, R, U, [A, "a", "z", 3], R, D("a"), U, D("a"), U, N],
         "A commit without edits keeps the redo step. The edit of \"z\" discards it, so the next redo returns false."),
    case("h-same-value", True, [[A, "a", "x", 5], C, [A, "a", "x", 5], C, U, D("a"), U, D("a"), U, R, R, R, D("a")]),
    case("h-back-to-start", True, [[A, "a", "x", 1], C, [A, "a", "x", 2], [A, "a", "x", 1], C, U, D("a"), U, D("a"), N]),
    case("h-redo-lost-by-open-edit", True, [[A, "a", "x", 1], C, [A, "b", "x", 2], C, U, U, [A, "c", "x", 3], R, U, N, R, D("c"), R]),
    case("h-undo-twice-with-open", True, [[A, "a", "x", 1], C, [A, "a", "x", 2], [A, "a", "y", 3], U, U, N, R, D("a"), R, D("a"), R]),
    case("h-order", True, [[A, "l", p, v] for v, p in enumerate(["b", "ab", "a", "ba", "z", "aa"])] + [D("l"), U, D("l"), R, D("l")]),
    case("h-layer-and-property-names", True, [[A, "ab", "c", 1], [A, "a", "bc", 2], C, [A, "a", "b", 3], D("ab"), D("a"), U, D("ab"), D("a"), D("abc"), N]),
]
names = ["a", "b", "c", "d", "e", "f", "g", "h", "i", "j"]
for i, (n, l, p, w) in enumerate([(60, 2, 2, (4, 2, 2, 2, 2, 1)), (300, 3, 3, (5, 2, 3, 2, 2, 1)), (800, 6, 4, (6, 2, 2, 2, 2, 1)), (1000, 10, 8, (3, 2, 5, 5, 3, 1)), (1000, 4, 10, (20, 1, 1, 1, 2, 1))]):
    tests.append(case(f"h-rand-{i}", True, rand(rng, n, names[:l], names[:p], w)))
wide = [chr(97 + i) + chr(97 + j) for i in range(26) for j in range(26)]
build = [[A, w, "x", i] for i, w in enumerate(wide)] + [C]
tests.append(case("h-large-drawing", True, build + [x for i in range(400) for x in ([A, wide[i], "x", 7], C, U, R, D(wide[i]))] + [U] * 400 + [N, U, N]))
tests.append(case("h-one-slider", True, [[A, "a", "x", i] for i in range(1500)] + [U, N] + [R, U] * 400 + [R, D("a")]))
(here / "tests.json").write_text(json.dumps(tests, separators=(",", ":")) + "\n")
print(len(tests), "tests")
