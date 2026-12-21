"""Regenerates tests.json deterministically from the Python reference solution, cross-checked
against itertools.permutations for small n."""
import json, random, importlib.util, pathlib, math
from itertools import islice, permutations

here = pathlib.Path(__file__).parent
spec = importlib.util.spec_from_file_location("solution", here / "solution.py")
mod = importlib.util.module_from_spec(spec); spec.loader.exec_module(mod)


def case(id, hidden, n, k, explanation=None):
    got = mod.Solution().kthPermutation(n, k)
    if n <= 8:
        assert got == list(next(islice(permutations(range(1, n + 1)), k - 1, None))), id
    assert sorted(got) == list(range(1, n + 1))
    t = {"id": id, "hidden": hidden, "ctorArgs": [], "calls": [{"method": "kthPermutation", "args": [n, k]}],
         "expected": [got]}
    if explanation: t["explanation"] = explanation
    return t


rng = random.Random(47)
tests = [
    case("s1", False, 3, 4, "[1,2,3], [1,3,2], [2,1,3], then [2,3,1]."),
    case("s2", False, 4, 9, "Six permutations start with 1, so the ninth is the third starting with 2."),
    case("s3", False, 1, 1, "Only one permutation."),
    case("h-first", True, 9, 1),
    case("h-last", True, 9, math.factorial(9)),
    case("h-block-boundary", True, 5, 24),
    case("h-block-boundary-next", True, 5, 25),
    case("h-max-first", True, 15, 1),
    case("h-max-last", True, 15, math.factorial(15)),
    case("h-max-middle", True, 15, math.factorial(15) // 2),
    case("h-past-int", True, 13, 3 * 10**9),
]
for i in range(8):
    n = rng.randint(2, 15)
    tests.append(case(f"h-rand-{i}", True, n, rng.randint(1, math.factorial(n))))
for i in range(4):
    tests.append(case(f"h-small-{i}", True, 8, rng.randint(1, math.factorial(8))))
(here / "tests.json").write_text(json.dumps(tests, separators=(",", ":")) + "\n")
print(len(tests), "tests")
