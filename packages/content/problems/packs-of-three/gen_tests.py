"""Regenerates tests.json deterministically from the Python reference solution, cross-checked
against trying every three pears on the tray."""
import json, random, importlib.util, pathlib
from itertools import combinations

here = pathlib.Path(__file__).parent
spec = importlib.util.spec_from_file_location("solution", here / "solution.py")
mod = importlib.util.module_from_spec(spec); spec.loader.exec_module(mod)

def brute(d, weights):
    tray, out = [], []
    for w in weights:
        tray.append(w)
        packs = [sorted(p) for p in combinations(tray, 3) if max(p) - min(p) <= d]
        pack = min(packs, default=[])
        for p in pack: tray.remove(p)
        out.append(pack)
    return out


def case(id, hidden, d, weights, explanation=None):
    o = mod.PearPacker(d)
    got = [o.add(w) for w in weights]
    if len(weights) <= 150: assert got == brute(d, weights), id
    t = {"id": id, "hidden": hidden, "ctorArgs": [d], "calls": [{"method": "add", "args": [w]} for w in weights], "expected": got}
    if explanation: t["explanation"] = explanation
    return t


rng = random.Random(11)
for _ in range(3000):  # small trays, compared but not stored
    case("check", True, rng.randint(0, 6), [rng.randint(0, 25) for _ in range(rng.randint(1, 14))])

tests = [
    case("s1", False, 10, [150, 170, 158, 160, 165, 175],
         "The pear of 160 completes 150, 158, 160. Then 165 joins 170 on the tray, and 175 completes a pack with exactly 10 grams between lightest and heaviest."),
    case("s2", False, 5, [100, 104, 108, 109, 103],
         "100, 104, 108 are 8 grams apart, so the third pear stays. 109 makes 104, 108, 109 possible. Then only 100 and 103 are left."),
    case("s3", False, 4, [20, 21, 28, 29, 24, 25],
         "The pear of 24 fits with 20 and 21 and also with 28 and 29; the pack with the lighter pears is taken. 25 then fits with 28 and 29."),
    case("h-one", True, 0, [0]),
    case("h-equal-only", True, 0, [7, 7, 8, 8, 7, 8, 7, 7, 7, 9]),
    case("h-everything-fits", True, 10**9, [10**9, 0, 5 * 10**8, 3, 2, 1, 10**9]),
    case("h-two-sides", True, 10, [0, 20, 10, 30, 40, 50, 15, 45, 35]),
    case("h-new-is-lightest", True, 6, [50, 56, 49, 44, 43, 50, 62, 68, 61, 62]),
    case("h-descending", True, 3, list(range(100, 0, -2))),
]
for i, (n, d, top) in enumerate([(40, 3, 60), (100, 5, 400), (150, 0, 30), (150, 50, 8000)]):
    tests.append(case(f"h-rand-{i}", True, d, [rng.randint(0, top) for _ in range(n)]))
tests.append(case("h-mid", True, 1000, [rng.randint(0, 10**6) for _ in range(1200)]))
tests.append(case("h-large", True, 20000, [rng.randint(0, 10**9) for _ in range(5500)]))
(here / "tests.json").write_text(json.dumps(tests, separators=(",", ":")) + "\n")
print(len(tests), "tests")
