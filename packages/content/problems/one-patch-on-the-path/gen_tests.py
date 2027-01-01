"""Regenerates tests.json deterministically from the Python reference solution, cross-checked
against laying the patch at every position."""
import itertools, json, random, importlib.util, pathlib

here = pathlib.Path(__file__).parent
spec = importlib.util.spec_from_file_location("solution", here / "solution.py")
mod = importlib.util.module_from_spec(spec); spec.loader.exec_module(mod)

def brute(path, k):
    return max(len(run) for i in range(len(path) - k + 1) for run in (path[:i] + "1" * k + path[i + k:]).split("0"))


def case(id, hidden, path, k, explanation=None):
    assert 1 <= k <= len(path) <= 10**5 and set(path) <= {"0", "1"}, id
    got = mod.Solution().longestRide(path, k)
    if len(path) <= 2000: assert got == brute(path, k), id
    t = {"id": id, "hidden": hidden, "ctorArgs": [], "calls": [{"method": "longestRide", "args": [path, k]}], "expected": [got]}
    if explanation: t["explanation"] = explanation
    return t


def rand(rng, n, cracked):
    return "".join("0" if rng.random() < cracked else "1" for _ in range(n))


for n in range(1, 11):
    for p in itertools.product("01", repeat=n):
        for k in range(1, n + 1): assert mod.Solution().longestRide("".join(p), k) == brute("".join(p), k), (p, k)

rng = random.Random(95)
tests = [
    case("s1", False, "1011001101", 2, "The patch on slabs 4 and 5 joins the two smooth slabs on either side of it: 2 + 2 + 2."),
    case("s2", False, "10101", 2, "The patch covers one cracked slab and one smooth one. The other cracked slab remains, so three in a row is the most."),
    case("s3", False, "1110", 2, "The patch has to lie on the path, so it covers slabs 2 and 3. Then all four are smooth."),
    case("h-one", True, "0", 1),
    case("h-all-smooth", True, "1111111", 3),
    case("h-all-cracked", True, "00000000", 3),
    case("h-whole-path", True, "0100", 4),
    case("h-first-slab", True, "0111100101", 1),
    case("h-last-slab", True, "1001011110", 1),
    case("h-long-run-elsewhere", True, "00100" + "1" * 20, 3),
    case("h-gap-too-wide", True, "111100001111", 3),
]
for i, (n, cracked, k) in enumerate([(30, 0.5, 4), (100, 0.2, 7), (500, 0.05, 40), (2000, 0.01, 1)]):
    tests.append(case(f"h-rand-{i}", True, rand(rng, n, cracked), k))
tests.append(case("h-large-small-patch", True, rand(rng, 50000, 0.0005), 25))
tests.append(case("h-large", True, rand(rng, 10**5, 0.0002), 35000))
(here / "tests.json").write_text(json.dumps(tests, separators=(",", ":")) + "\n")
print(len(tests), "tests", [t["expected"][0] for t in tests])
