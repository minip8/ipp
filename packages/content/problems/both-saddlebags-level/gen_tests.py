"""Regenerates tests.json deterministically from the Python reference solution, cross-checked
against trying all pebbles up to a weight that is surely enough."""
import itertools, json, random, importlib.util, pathlib

here = pathlib.Path(__file__).parent
spec = importlib.util.spec_from_file_location("solution", here / "solution.py")
mod = importlib.util.module_from_spec(spec); spec.loader.exec_module(mod)


def brute(left, right):
    enough = sum(left) + sum(right) + len(left) + len(right)
    def weights(bag):
        return {sum(bag) + sum(p) for p in itertools.product(range(1, enough + 1), repeat=bag.count(0))}
    return min(weights(left) & weights(right), default=-1)


def case(id, hidden, left, right, explanation=None):
    for bag in (left, right): assert 1 <= len(bag) <= 10**5 and all(0 <= w <= 10**6 for w in bag)
    got = mod.Solution().lightestLevelLoad(list(left), list(right))
    if sum(left) + sum(right) <= 40 and max(left.count(0), right.count(0)) <= 3: assert got == brute(left, right), id
    t = {"id": id, "hidden": hidden, "ctorArgs": [], "calls": [{"method": "lightestLevelLoad", "args": [left, right]}], "expected": [got]}
    if explanation: t["explanation"] = explanation
    return t


def bag(rng, n, top, empty):
    return [0 if rng.random() < empty else rng.randint(1, top) for _ in range(n)]


rng = random.Random(28)
for _ in range(1500):  # more small bags than are worth storing
    case("small", True, bag(rng, rng.randint(1, 3), 6, 0.4), bag(rng, rng.randint(1, 3), 6, 0.4))

tests = [
    case("s1", False, [300, 0, 0], [150, 0, 200], "The right bag weighs at least 150 + 1 + 200 = 351 grams, and the left bag can weigh 300 + 20 + 31 = 351."),
    case("s2", False, [5, 0], [2, 1], "The right bag has no empty pocket and weighs 3 grams. The left bag weighs at least 6."),
    case("s3", False, [4, 3], [7], "There is nothing to fill, and both bags weigh 7 grams."),
    case("h-same-sum-one-pocket", True, [5], [5, 0]),
    case("h-full-bag-is-heavier", True, [9, 8], [0, 3, 0]),
    case("h-full-bag-just-reached", True, [2, 3], [0, 3, 0]),
    case("h-full-bag-just-missed", True, [0, 3, 0], [2, 2]),
    case("h-both-full-differ", True, [6, 1], [3, 3]),
    case("h-all-empty", True, [0], [0, 0, 0]),
    case("h-pebbles-decide", True, [0] * 50, [40, 0]),
    case("h-far-apart", True, [0], [10**6] * 6000),
    case("h-overflow-both", True, [10**6] * 5000 + [0], [0, 0] + [10**6] * 5000),
]
for i, (n, m, top, empty) in enumerate([(4, 4, 9, 0.3), (20, 30, 100, 0.2), (300, 280, 1000, 0.1)]):
    tests.append(case(f"h-rand-{i}", True, bag(rng, n, top, empty), bag(rng, m, top, empty)))
tests.append(case("h-large", True, bag(rng, 4000, 10**6, 0.2), bag(rng, 5000, 10**6, 0.3)))
tests.append(case("h-large-full-too-light", True, bag(rng, 5, 10**6, 0), bag(rng, 3000, 10**4, 0.5)))
(here / "tests.json").write_text(json.dumps(tests, separators=(",", ":")) + "\n")
print(len(tests), "tests", (here / "tests.json").stat().st_size)
