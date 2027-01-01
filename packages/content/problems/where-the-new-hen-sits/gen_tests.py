"""Regenerates tests.json deterministically from the Python reference solution, cross-checked
against trying every move, also on every possible henhouse of up to six hens."""
import json, random, importlib.util, pathlib
from itertools import product

here = pathlib.Path(__file__).parent
spec = importlib.util.spec_from_file_location("solution", here / "solution.py")
mod = importlib.util.module_from_spec(spec); spec.loader.exec_module(mod)

def lowest_empty(hens):
    return min(set(range(len(hens) + 1)) - set(hens))


def brute(hens):
    n = len(hens)
    return sorted({lowest_empty(hens)} | {lowest_empty(hens[:i] + [to] + hens[i + 1:]) for i in range(n) for to in range(hens[i] + 1, n)})


def case(id, hidden, hens, explanation=None):
    assert 1 <= len(hens) <= 10**5 and all(0 <= h < len(hens) for h in hens), id
    got = mod.Solution().possibleBoxes(list(hens))
    if len(hens) <= 60: assert got == brute(hens), id
    t = {"id": id, "hidden": hidden, "ctorArgs": [], "calls": [{"method": "possibleBoxes", "args": [hens]}], "expected": [got]}
    if explanation: t["explanation"] = explanation
    return t


def rand(rng, n, lone, shared, gap):
    """Boxes 0 to lone+shared-1 taken, `shared` of them by two hens, then an empty one, `gap` taken ones,
    an empty one, and the rest of the hens anywhere above that."""
    boxes = list(range(lone + shared))
    hens = boxes + rng.sample(boxes, shared) + [lone + shared + 1 + i for i in range(gap)]
    hens += [rng.randint(lone + shared + gap + 2, n - 1) for _ in range(n - len(hens))]
    rng.shuffle(hens)
    return hens


for n in range(1, 7):
    for hens in product(range(n), repeat=n):
        assert mod.Solution().possibleBoxes(list(hens)) == brute(list(hens)), hens

rng = random.Random(234)
perm = list(range(9)); rng.shuffle(perm)
big = list(range(9000)); rng.shuffle(big)
tests = [
    case("s1", False, [1, 0, 4, 1, 2, 7, 4, 0], "As in the table. Box 2 has a single hen, while boxes 0 and 1 have two each."),
    case("s2", False, [3, 1, 1, 2], "Box 0 is empty, and no hen can move to a lower box. The new hen takes box 0 after any move."),
    case("s3", False, [0, 0, 1], "Without a move she takes box 2. If the hen in box 1 moves to box 2, box 1 is free. If one of the hens in box 0 moves to box 2, all three boxes are taken and box 3 is next."),
    case("h-one-hen", True, [0]),
    case("h-all-in-first", True, [0] * 7),
    case("h-all-in-last", True, [6] * 7),
    case("h-one-each", True, perm),
    case("h-last-box-lone", True, [0, 1, 2, 5, 0, 4]),
    case("h-shared-only-above", True, [0, 1, 4, 4, 5, 5, 7, 7]),
    case("h-next-is-taken", True, [0, 0, 2, 3, 4, 6, 6, 7]),
    case("h-up-to-n", True, [0, 1, 1, 3, 4, 5]),
]
for i, a in enumerate([(12, 2, 2, 1), (40, 10, 3, 6), (60, 5, 12, 0), (500, 150, 60, 80)]):
    tests.append(case(f"h-rand-{i}", True, rand(rng, *a)))
tests.append(case("h-large-one-each", True, big))
tests.append(case("h-large", True, rand(rng, 12000, 4000, 1000, 3000)))
(here / "tests.json").write_text(json.dumps(tests, separators=(",", ":")) + "\n")
print(len(tests), "tests")
