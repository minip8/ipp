"""Regenerates tests.json deterministically from the Python reference solution, cross-checked
against plain lists that follow the rules word for word."""
import json, random, importlib.util, pathlib

here = pathlib.Path(__file__).parent
spec = importlib.util.spec_from_file_location("solution", here / "solution.py")
mod = importlib.util.module_from_spec(spec); spec.loader.exec_module(mod)

class Brute:
    def __init__(self, layers):
        self.cap = []
        for n in layers:
            c = [1, 2]
            for _ in range(n): c.append(c[-1] + c[-2])
            self.cap.append(c[:n])
        self.box = [[[] for _ in range(n)] for n in layers]  # top layer first, tubs are (weight, id, good until)

    def stow(self, time, freezer, id, weight, keep):
        if freezer >= len(self.box) or any(t[1] == id for b in self.box for l in b for t in l): return False
        for cap, layer in list(zip(self.cap[freezer], self.box[freezer]))[::-1]:
            if len(layer) < cap:
                layer.append((weight, id, time + keep)); return True
        return False

    def serve(self, time, freezer, count):
        out = []
        for _ in range(count if freezer < len(self.box) else 0):
            box = self.box[freezer]
            tops = [i for i, l in enumerate(box) if l]
            if not tops: break
            i = tops[0]
            reach = [(-t[0], t[1], i, t) for t in box[i]]
            if len(box[i]) / self.cap[freezer][i] < 0.5 and i + 1 < len(box): reach += [(-t[0], t[1], i + 1, t) for t in box[i + 1]]
            _, _, at, tub = min(reach)
            box[at].remove(tub)
            if at != i:
                drop = sorted(box[i], key=lambda t: (t[0], -t[1]))[0]
                box[i].remove(drop); box[at].append(drop)
            if tub[2] >= time: out.append(tub[1])
        return out


def case(id, hidden, layers, calls, explanation=None):
    o, b = mod.ChestFreezers(layers[:]), Brute(layers)
    got = [getattr(o, m)(*a) for m, a in calls]
    if len(calls) <= 1000: assert got == [getattr(b, m)(*a) for m, a in calls], id
    t = {"id": id, "hidden": hidden, "ctorArgs": [layers], "calls": [{"method": m, "args": a} for m, a in calls], "expected": got}
    if explanation: t["explanation"] = explanation
    return t


def stow(*a): return ("stow", list(a))
def serve(*a): return ("serve", list(a))


def rand(rng, n, layers, ids, heaviest, keep, serves, most, gap=3):
    t, calls = 0, []
    for _ in range(n):
        t += rng.randint(0, gap)
        f = rng.randrange(len(layers)) if rng.random() < .98 else len(layers)
        if rng.random() < serves: calls.append(serve(t, f, rng.randint(1, most)))
        else: calls.append(stow(t, f, rng.randint(1, ids), rng.randint(1, heaviest), rng.randint(1, keep)))
    return layers, calls


rng = random.Random(33)
bottom = [stow(0, 0, 21, 4, 90), stow(0, 0, 22, 9, 90), stow(0, 0, 23, 6, 90), stow(0, 0, 24, 2, 90)]
tests = [
    case("s1", False, [4, 1], bottom + [stow(0, 0, 25, 9, 10), stow(1, 0, 26, 3, 90), serve(20, 0, 2), stow(21, 1, 23, 5, 9),
         stow(21, 1, 25, 5, 9), stow(22, 1, 27, 5, 9), serve(30, 1, 3)],
         "The first serve takes out 22 and then 25, which was good until 10 and is thrown away. That frees the id 25 for the other freezer."),
    case("s2", False, [2], [stow(0, 0, 1, 50, 99), stow(0, 0, 2, 40, 99), stow(0, 0, 3, 10, 99), serve(5, 0, 1), serve(5, 0, 5)],
         "Tub 3 is alone in the top layer, which holds 1 and is therefore full, so only 3 is within reach at first. After that, 1 and 2 are left."),
    case("s3", False, [4], [stow(0, 0, i, w, 50) for i, w in [(1, 8), (2, 8), (3, 8), (4, 8), (5, 8), (6, 7)]] + [stow(3, 0, 7, 7, 50), serve(4, 0, 1), stow(4, 0, 8, 5, 50), serve(5, 0, 3)],
         "With tubs 6 and 7 the layer for 3 is more than half full, so the first serve takes 6 and not a heavier one from beneath. With 7 and 8 it is the same again: 7 is taken. "
         "Then 8 is alone, the bottom layer is within reach, 1 is taken and 8 drops. The last one is 2."),
    case("h-no-freezer", True, [1], [stow(0, 1, 5, 5, 5), serve(0, 1, 5), serve(0, 0, 5), stow(0, 0, 5, 5, 5), serve(0, 10**4, 1), serve(0, 0, 1)]),
    case("h-old-keeps-place", True, [1, 1], [stow(0, 0, 5, 5, 5), stow(6, 0, 6, 5, 5), stow(6, 1, 5, 5, 5), serve(6, 0, 1), stow(6, 1, 5, 7, 5), stow(6, 0, 6, 5, 5), serve(11, 1, 1), serve(12, 0, 1)]),
    case("h-drop-tie", True, [4], [stow(0, 0, i, 9, 99) for i in range(10, 15)] + [stow(0, 0, i, 5, 99) for i in (3, 1, 2)] + [stow(0, 0, i, 1, 99) for i in (8, 9)] + [serve(1, 0, 1) for _ in range(10)]),
    case("h-drop-tie-two", True, [5], [stow(0, 0, i, 9, 99) for i in range(10, 18)] + [stow(0, 0, i, 5, 99) for i in (2, 1)] + [serve(1, 0, 1), stow(1, 0, 20, 5, 99), serve(1, 0, 1), stow(1, 0, 4, 9, 99), stow(1, 0, 5, 1, 99)] + [serve(1, 0, 2) for _ in range(6)]),
    case("h-id-back-heavier", True, [4], [stow(0, 0, i, 10 * i, 9) for i in range(1, 7)] + [serve(1, 0, 2), stow(1, 0, 6, 1, 9), stow(1, 0, 5, 2, 9), serve(1, 0, 3), stow(2, 0, 6, 35, 9), serve(2, 0, 9)]),
    case("h-far-times", True, [25], [stow(10**9, 0, 10**9, 10**9, 10**9), stow(10**9, 0, 1, 10**9, 1), serve(10**9, 0, 10**5)]),
]
for i, a in enumerate([(60, [3, 2], 15, 4, 40, .3, 3), (200, [5], 60, 6, 300, .25, 4), (400, [6, 5, 1, 4], 150, 20, 400, .2, 6), (400, [7], 300, 5, 200, .1, 8)]):
    tests.append(case(f"h-rand-{i}", True, *rand(rng, *a)))
ids = list(range(1, 1801)); rng.shuffle(ids)
tests.append(case("h-large", True, [15], [stow(i // 4, 0, id, rng.randint(1, 999), rng.randint(300, 900)) for i, id in enumerate(ids[:1500])]
     + [c for i, id in enumerate(ids[1500:]) for c in (serve(400 + i, 0, rng.randint(1, 12)), stow(400 + i, 0, id, rng.randint(1, 999), 500))] + [serve(800, 0, 10**5)]))
for _ in range(600):  # checked here but not stored
    case("check", True, *rand(rng, 80, [rng.randint(1, 6) for _ in range(rng.randint(1, 3))], rng.randint(5, 60), rng.randint(1, 9), 150, rng.random() / 2, 4))
(here / "tests.json").write_text(json.dumps(tests, separators=(",", ":")) + "\n")
print(len(tests), "tests")
for t in tests[:3]: print(t["id"], t["expected"])
