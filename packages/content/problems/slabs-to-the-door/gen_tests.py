"""Regenerates tests.json deterministically from the Python reference solution, cross-checked
against laying every path one by one, and for longer paths against counting the sets of slabs and
the orders of each."""
import json, random, importlib.util, pathlib
from math import factorial

here = pathlib.Path(__file__).parent
spec = importlib.util.spec_from_file_location("solution", here / "solution.py")
mod = importlib.util.module_from_spec(spec); spec.loader.exec_module(mod)
MOD = 1_000_000_007


def lay(slabs, left):
    return 1 if left == 0 else sum(lay(slabs, left - s) for s in slabs if s <= left)


def by_sets(slabs, left, used=0, repeats=1):
    """Chooses how many of each kind to use, then counts the orders as a multinomial."""
    if not slabs: return factorial(used) // repeats if left == 0 else 0
    return sum(by_sets(slabs[1:], left - k * slabs[0], used + k, repeats * factorial(k)) for k in range(left // slabs[0] + 1))


def case(id, hidden, slabs, length, explanation=None):
    got = mod.Solution().countPaths(list(slabs), length)
    if length <= 14: assert got == lay(slabs, length) % MOD, id
    if len(slabs) <= 3 and length // min(slabs) <= 200: assert got == by_sets(slabs, length) % MOD, id
    t = {"id": id, "hidden": hidden, "ctorArgs": [], "calls": [{"method": "countPaths", "args": [slabs, length]}], "expected": [got]}
    if explanation: t["explanation"] = explanation
    return t


rng = random.Random(23)
for _ in range(300): case("check", True, rng.sample(range(1, 16), rng.randint(1, 6)), rng.randint(1, 14))

tests = [
    case("s1", False, [20, 50, 30], 70, "20 50, 50 20, 20 20 30, 20 30 20 and 30 20 20."),
    case("s2", False, [40, 60], 90, "No row of these slabs is 90 cm long."),
    case("s3", False, [1, 2], 5, "One path of five short slabs, four with one long slab, and three with two long slabs."),
    case("h-one-slab-fits", True, [25], 25),
    case("h-one-kind", True, [7], 9996),
    case("h-all-too-long", True, [500, 10000], 499),
    case("h-exact-and-longer", True, [12, 5, 30, 31], 30),
    case("h-odd-length", True, [2, 4, 6, 8], 9999),
    case("h-long-slabs-first", True, [90, 45, 15], 900),
    case("h-past-the-modulus", True, [1, 2], 60),
    case("h-only-powers", True, [64, 1, 16, 4], 300),
    case("h-thousand", True, [3, 10, 21, 33], 1000),
    case("h-short-slab-long-path", True, [1], 10000),
    case("h-two-kinds-long", True, [1, 10000], 10000),
    case("h-mixed", True, rng.sample(range(1, 10001), 100), 9973),
    case("h-large", True, rng.sample(range(1, 101), 100), 10000),
]
(here / "tests.json").write_text(json.dumps(tests, separators=(",", ":")) + "\n")
print(len(tests), "tests")
