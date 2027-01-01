"""Regenerates tests.json deterministically from the Python reference solution, cross-checked
against every subset of the digits."""
import json, random, importlib.util, itertools, pathlib

here = pathlib.Path(__file__).parent
spec = importlib.util.spec_from_file_location("solution", here / "solution.py")
mod = importlib.util.module_from_spec(spec); spec.loader.exec_module(mod)

def brute(s):
    best = 0
    for mask in range(1 << len(s)):
        t = "".join(c for i, c in enumerate(s) if mask >> i & 1)
        if t.count("1") % 2 == 0 and t.count("2") % 2 == 0: best = max(best, int(t or "0"))
    return str(best) if best else ""


for n in range(1, 10):
    for p in itertools.product("12", repeat=n):
        assert mod.Solution().largestLeft("".join(p)) == brute("".join(p)), p


def case(id, hidden, s, explanation=None):
    got = mod.Solution().largestLeft(s)
    if len(s) <= 14: assert got == brute(s), id
    t = {"id": id, "hidden": hidden, "ctorArgs": [], "calls": [{"method": "largestLeft", "args": [s]}], "expected": [got]}
    if explanation: t["explanation"] = explanation
    return t


def rand(rng, ones, twos):
    s = list("1" * ones + "2" * twos)
    rng.shuffle(s)
    return "".join(s)


rng = random.Random(5)
tests = [
    case("s1", False, "211212", "Three of each digit, so one of each has to go. 2121 is the largest of the four numbers of four digits that can be left."),
    case("s2", False, "1221", "Both digits already appear twice, so everything stays."),
    case("s3", False, "12", "Each digit appears once. Neither can stay, so nothing is left."),
    case("h-one", True, "2"),
    case("h-ones-odd", True, "2212111"),
    case("h-ones-behind", True, "2222111"),
    case("h-twos-odd", True, "2121211"),
    case("h-twos-first", True, "2111"),
    case("h-both", True, "12211212111222"),
    case("h-single-two", True, "1112111"),
    case("h-rand-0", True, rand(rng, 7, 7)),
    case("h-rand-1", True, rand(rng, 101, 100)),
    case("h-rand-2", True, rand(rng, 500, 301)),
    case("h-all-twos", True, "2" * 2001),
    case("h-blocks", True, "1" * 5001 + "2" * 5001),
    case("h-large", True, rand(rng, 40001, 35001)),
]
(here / "tests.json").write_text(json.dumps(tests, separators=(",", ":")) + "\n")
print(len(tests), "tests")
