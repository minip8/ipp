"""Regenerates tests.json deterministically from the Python reference solution, run through the
harness and cross-checked against a plain sum that also demands every drawer is read exactly once."""
import json, math, random, importlib.util, itertools, pathlib

here = pathlib.Path(__file__).parent
spec = importlib.util.spec_from_file_location("solution", here / "solution.py")
mod = importlib.util.module_from_spec(spec); spec.loader.exec_module(mod)
exec((here / "harness.py").read_text(), mod.__dict__)


def case(id, hidden, levels, drawers, explanation=None):
    assert len(drawers) == math.prod(levels), id
    got = mod.SeedVaultCheck().countSeeds(list(levels), list(drawers))
    left = dict(zip(itertools.product(*map(range, levels)), drawers))
    assert mod.Solution().countSeeds(list(levels), lambda a: left.pop(tuple(a))) == got == sum(drawers) and not left, id
    t = {"id": id, "hidden": hidden, "ctorArgs": [], "calls": [{"method": "countSeeds", "args": [levels, drawers]}], "expected": [got]}
    if explanation: t["explanation"] = explanation
    return t


def rand(rng, levels, most):
    return levels, [rng.randint(0, most) for _ in range(math.prod(levels))]


rng = random.Random(158)
tests = [
    case("s1", False, [2, 3], [4, 0, 7, 1, 5, 2], "The six drawers hold 4 + 0 + 7 + 1 + 5 + 2 = 19 seeds."),
    case("s2", False, [2, 1, 2], [10, 20, 30, 40], "Addresses have three numbers and the middle one is always 0. The drawers [0,0,0], [0,0,1], [1,0,0] and [1,0,1] hold 100 seeds."),
    case("s3", False, [3, 0, 2], [], "The second level has no choices, so there is no drawer at all."),
    case("h-one", True, [1], [6]),
    case("h-one-level", True, *rand(rng, [9], 50)),
    case("h-empty-last", True, [4, 0], []),
    case("h-empty-first", True, [0, 5], []),
    case("h-all-ones", True, [1] * 16, [123]),
    case("h-carry", True, *rand(rng, [2, 3, 3], 100)),
    case("h-big-values", True, [3, 2, 4], [10**9] * 24),
    case("h-uneven", True, *rand(rng, [1, 7, 1, 1, 5, 2, 1], 10**6)),
    case("h-last-only", True, [5, 1, 4], [0] * 19 + [1]),
]
for i in range(4):
    tests.append(case(f"h-rand-{i}", True, *rand(rng, [rng.randint(1, 4) for _ in range(rng.randint(3, 7))], 999)))
tests.append(case("h-deep", True, *rand(rng, [2] * 15, 9)))
tests.append(case("h-wide", True, *rand(rng, [30, 1000], 9)))
(here / "tests.json").write_text(json.dumps(tests, separators=(",", ":")) + "\n")
print(len(tests), "tests")
