"""Regenerates tests.json deterministically from the Python reference solution, cross-checked
against trying every order of the acts."""
import json, random, importlib.util, pathlib
from itertools import permutations

here = pathlib.Path(__file__).parent
spec = importlib.util.spec_from_file_location("solution", here / "solution.py")
mod = importlib.util.module_from_spec(spec); spec.loader.exec_module(mod)

def brute(lists):
    valid = []
    for order in permutations(sorted({a for l in lists for a in l})):
        if all([a for a in order if a in l] == l for l in lists): valid.append(list(order))
    return (valid[0] if valid else []), len(valid) == 1


def check(lists):
    o = mod.RunningOrder([list(l) for l in lists])
    got = list(o.merged()), o.isOnly()
    if len({a for l in lists for a in l}) <= 7: assert got == brute(lists), lists
    return got


def case(id, hidden, lists, explanation=None, calls=("merged", "isOnly")):
    answers = dict(zip(("merged", "isOnly"), check(lists)))
    t = {"id": id, "hidden": hidden, "ctorArgs": [lists], "calls": [{"method": c, "args": []} for c in calls], "expected": [answers[c] for c in calls]}
    if explanation: t["explanation"] = explanation
    return t


def hide(rng, n, k, longest, top, chain=False):
    """k lists remembered from one true order of n acts; with chain, every two neighbours are on some list."""
    order = rng.sample(range(1, top + 1), n)
    lists = [[order[i] for i in sorted(rng.sample(range(n), rng.randint(1, min(n, longest))))] for _ in range(k)]
    if chain: lists += [order[i:i + 5] for i in range(0, n - 1, 4)]
    rng.shuffle(lists)
    return lists


rng = random.Random(44)
for _ in range(500):
    n = rng.randint(1, 6)
    lists = hide(rng, n, rng.randint(1, 4), 4, 9, rng.random() < 0.3)
    if rng.random() < 0.3: lists.append(rng.sample(range(1, 10), 2))
    if len({a for l in lists for a in l}) <= 7: check(lists)
tests = [
    case("s1", False, [[4, 9, 2], [9, 7, 2]], "Act 7 played after 9 and before 2, and 4 played before 9, so nothing can be moved."),
    case("s2", False, [[5, 1], [3, 1]], "Acts 3 and 5 both played before 1, but nobody knows which of them was first. The smaller number goes in front."),
    case("s3", False, [[6, 2, 8], [8, 6]], "The first list has 6 before 8 and the second has 8 before 6, so no order fits both."),
    case("h-one-act", True, [[10**9]], calls=("isOnly", "merged", "isOnly")),
    case("h-single-lists", True, [[8], [3], [8], [5]], calls=("isOnly", "merged", "merged")),
    case("h-cycle-of-three", True, [[1, 2], [2, 3], [3, 1]]),
    case("h-stuck-later", True, [[1, 2, 3], [3, 2]]),
    case("h-free-and-stuck", True, [[7, 4], [4, 7], [1, 9]], calls=("isOnly", "merged")),
    case("h-repeated-pair", True, [[3, 1, 2], [3, 1], [1, 2], [3, 2]]),
    case("h-head-waits", True, [[2, 10, 5], [7, 1, 2]]),
    case("h-choice-at-the-end", True, [[30, 20, 10], [30, 20, 15]]),
    case("h-apart", True, [[9, 1], [8, 2], [7, 3]]),
]
for i, a in enumerate([(7, 3, 5, 30), (7, 2, 4, 30, True), (40, 12, 10, 100), (60, 5, 12, 10**9, True), (400, 150, 6, 10**9)]):
    tests.append(case(f"h-rand-{i}", True, hide(rng, *a)))
long = hide(rng, 2000, 300, 8, 10**9, True)
tests.append(case("h-large-only", True, long))
order = check(long)[0]
tests.append(case("h-large-cycle", True, [order[i:i + 400] for i in range(0, 2000, 399)] + [[order[-1], order[700]]]))
tests.append(case("h-large-pairs", True, hide(rng, 6000, 3500, 2, 99999) + [[a] for a in rng.sample(range(10**5, 2 * 10**5), 3000)]))
(here / "tests.json").write_text(json.dumps(tests, separators=(",", ":")) + "\n")
print(len(tests), "tests;", sum(t["expected"][t["calls"].index({"method": "isOnly", "args": []})] for t in tests), "with one order")
