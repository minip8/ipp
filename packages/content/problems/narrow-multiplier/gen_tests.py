"""Regenerates tests.json deterministically from the Python reference solution, cross-checked
against Python's own big integers."""
import json, random, importlib.util, pathlib

here = pathlib.Path(__file__).parent
spec = importlib.util.spec_from_file_location("solution", here / "solution.py")
mod = importlib.util.module_from_spec(spec); spec.loader.exec_module(mod)

ALL = 2**32 - 1


def solve(a, b):
    got = mod.Solution().multiply(a, b)
    assert got == list(divmod(a * b, 2**32)), (a, b)
    return got


def case(id, hidden, a, b, explanation=None):
    t = {"id": id, "hidden": hidden, "ctorArgs": [], "calls": [{"method": "multiply", "args": [a, b]}], "expected": [solve(a, b)]}
    if explanation: t["explanation"] = explanation
    return t


rng = random.Random(16)
edges = [0, 1, 2, 65534, 65535, 65536, 65537, 2**31 - 1, 2**31, ALL - 65535, ALL - 1, ALL]
for a in edges:
    for b in edges: solve(a, b)
for _ in range(5000): solve(rng.randrange(2**32), rng.randrange(2**32))

tests = [
    case("s1", False, 100000, 100000, "The product is 10000000000 = 2 * 4294967296 + 1410065408."),
    case("s2", False, 65536, 65536, "2^16 * 2^16 is exactly 2^32: one in the high word and nothing in the low word."),
    case("s3", False, ALL, ALL, "(2^32 - 1)^2 = 2^64 - 2^33 + 1 = (2^32 - 2) * 2^32 + 1."),
    case("h-zero", True, 0, ALL),
    case("h-one", True, ALL, 1),
    case("h-low-halves", True, 65535, 65535),
    case("h-fits-low", True, 1234, 56789),
    case("h-high-halves", True, ALL - 65535, ALL - 65535),
    case("h-high-by-low", True, ALL - 65535, 65535),
    case("h-low-by-all", True, 65535, ALL),
    case("h-just-over", True, 65537, 65535),
    # Adding the four products in 32 bits: a carry into the high word from the low word only, then from the middle only.
    case("h-carry-from-low", True, 131071, 131071),
    case("h-carry-from-middle", True, 3087325216, 3952042575),
    case("h-top-bits", True, 2**31, 2**31),
    case("h-double", True, 2**31, 2),
]
for i in range(6):
    tests.append(case(f"h-rand-{i}", True, rng.randrange(2**32), rng.randrange(2**32)))
(here / "tests.json").write_text(json.dumps(tests, separators=(",", ":")) + "\n")
print(len(tests), "tests")
