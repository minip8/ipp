"""Regenerates tests.json deterministically from the Python reference solution, cross-checked
against a version that builds the word one bit at a time."""
import json, random, importlib.util, pathlib

here = pathlib.Path(__file__).parent
spec = importlib.util.spec_from_file_location("solution", here / "solution.py")
mod = importlib.util.module_from_spec(spec); spec.loader.exec_module(mod)

ALL = 2**32 - 1

def brute(word, start, end, value):
    bits = list(reversed(f"{word:032b}"))
    new = list(reversed(f"{value:032b}"))
    for i in range(start, end + 1): bits[i] = new[i - start]
    return int("".join(reversed(bits)), 2)


def solve(*args):
    got = mod.Solution().writeField(*args)
    assert got == brute(*args), args
    return got


def case(id, hidden, *args, explanation=None):
    t = {"id": id, "hidden": hidden, "ctorArgs": [], "calls": [{"method": "writeField", "args": list(args)}], "expected": [solve(*args)]}
    if explanation: t["explanation"] = explanation
    return t


rng = random.Random(32)
word = lambda: rng.randrange(2**32)
tests = [
    case("s1", False, 255, 2, 5, 9, explanation="Bits 5 to 2 were 1111 and become 1001. The other bits of 1111 1111 stay: 1110 0111 is 231."),
    case("s2", False, 0, 4, 6, 25, explanation="The field has room for three bits, so 11001 is cut to 001, and bit 4 alone is 16."),
    case("s3", False, 2863311530, 9, 4, 63, explanation="start is above end, so there is no field and the word stays as it was."),
    case("h-clear", True, ALL, 8, 15, 0),
    case("h-whole-word", True, 305419896, 0, 31, 2271560481),
    case("h-whole-word-zero", True, ALL, 0, 31, 0),
    case("h-top-bit-set", True, 0, 31, 31, 1),
    case("h-top-bit-clear", True, ALL, 31, 31, 0),
    case("h-bottom-bit", True, ALL, 0, 0, 2),
    case("h-upper-half", True, 43981, 16, 31, 4660),
    case("h-31-bits", True, ALL, 1, 31, 0),
    case("h-wide-value", True, 0, 12, 19, ALL),
    case("h-wide-value-top", True, 0, 28, 31, ALL),
    case("h-empty-neighbours", True, ALL, 1, 0, 0),
    case("h-empty-far", True, 12345, 31, 0, ALL),
]
for s in range(32):
    for e in range(32): solve(word(), s, e, word())
for i, (s, e) in enumerate([(3, 17), (14, 14), (0, 30), (22, 31), (5, 27)]):
    tests.append(case(f"h-rand-{i}", True, word(), s, e, word()))
(here / "tests.json").write_text(json.dumps(tests, separators=(",", ":")) + "\n")
print(len(tests), "tests")
