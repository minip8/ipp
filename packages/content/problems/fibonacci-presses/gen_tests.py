"""Regenerates tests.json deterministically from the Python reference solution, cross-checked
against a search outwards from x that recognises Fibonacci numbers by the perfect-square test."""
import json, random, importlib.util, pathlib
from math import isqrt

here = pathlib.Path(__file__).parent
spec = importlib.util.spec_from_file_location("solution", here / "solution.py")
mod = importlib.util.module_from_spec(spec); spec.loader.exec_module(mod)


def is_fib(n):
    return n >= 0 and any(s >= 0 and isqrt(s) ** 2 == s for s in (5 * n * n - 4, 5 * n * n + 4))


def brute(x):
    return next(d for d in range(x + 2) if is_fib(x - d) or is_fib(x + d))


def case(id, hidden, x, explanation=None):
    got = mod.Solution().fewestPresses(x)
    assert got == brute(x), id
    t = {"id": id, "hidden": hidden, "ctorArgs": [], "calls": [{"method": "fewestPresses", "args": [x]}], "expected": [got]}
    if explanation: t["explanation"] = explanation
    return t


for x in range(3000): assert mod.Solution().fewestPresses(x) == brute(x), x

rng = random.Random(294)
tests = [
    case("s1", False, 17, "13 and 21 are both 4 presses away, and no Fibonacci number is closer."),
    case("s2", False, 21, "21 is a Fibonacci number, so no press is needed."),
    case("s3", False, 30, "34 is 4 presses away; 21 is 9 away."),
    case("h-zero", True, 0), case("h-one", True, 1), case("h-two", True, 2), case("h-four", True, 4), case("h-six", True, 6),
    case("h-just-below", True, 46367), case("h-just-above", True, 46369),
    case("h-farthest", True, (514229 + 832040) // 2), case("h-last-fib", True, 832040), case("h-max", True, 10**6),
]
for i, top in enumerate([100, 1000, 10**4, 10**5, 10**6, 10**6]):
    tests.append(case(f"h-rand-{i}", True, rng.randint(top // 10, top)))
(here / "tests.json").write_text(json.dumps(tests, separators=(",", ":")) + "\n")
print(len(tests), "tests")
