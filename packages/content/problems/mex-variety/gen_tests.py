"""Regenerates tests.json deterministically from the Python reference solution, cross-checked
against listing every order for n <= 7, and against the sum n! over all k for larger n."""
import json, importlib.util, pathlib
from collections import Counter
from functools import lru_cache
from itertools import permutations
from math import factorial

here = pathlib.Path(__file__).parent
spec = importlib.util.spec_from_file_location("solution", here / "solution.py")
mod = importlib.util.module_from_spec(spec); spec.loader.exec_module(mod)
MOD = 10**9 + 7


def mex(part):
    return next(v for v in range(len(part) + 1) if v not in part)


@lru_cache(None)
def brute(n):
    return Counter(len({mex(p[i:j]) for i in range(n) for j in range(i + 1, n + 1)}) for p in permutations(range(n)))


for n in range(1, 8):
    for k in range(1, n + 2): assert mod.Solution().countOrders(n, k) == brute(n)[k], (n, k)
for n in (20, 45):
    assert sum(mod.Solution().countOrders(n, k) for k in range(1, n + 2)) % MOD == factorial(n) % MOD


def case(id, hidden, n, k, explanation=None):
    t = {"id": id, "hidden": hidden, "ctorArgs": [], "calls": [{"method": "countOrders", "args": [n, k]}], "expected": [mod.Solution().countOrders(n, k)]}
    if explanation: t["explanation"] = explanation
    return t


tests = [
    case("s1", False, 3, 3, "Only 0 2 1 and 1 2 0 have three different values, as in the table."),
    case("s2", False, 1, 1, "The only part is [0], and its mex is 1."),
    case("s3", False, 4, 5, "The values 0 to 4 all occur in 8 orders, for example 2 0 1 3: the parts 2, 0, 0 1, 2 0 1 and the whole row have mex 0, 1, 2, 3 and 4."),
    case("h-one-none", True, 1, 2),
    case("h-two", True, 2, 3),
    case("h-two-none", True, 2, 2),
    case("h-too-few", True, 50, 1),
    case("h-four", True, 4, 4),
    case("h-seven", True, 7, 5),
    case("h-thirteen", True, 13, 6),
    case("h-forty", True, 40, 11),
    case("h-full", True, 1000, 1001),
    case("h-least", True, 1000, 3),
    case("h-large-typical", True, 1500, 16),
    case("h-large-middle", True, 1500, 750),
    case("h-large-full", True, 1500, 1501),
    case("h-large-high", True, 1499, 1400),
]
(here / "tests.json").write_text(json.dumps(tests, separators=(",", ":")) + "\n")
print(len(tests), "tests", [t["expected"][0] for t in tests])
