"""Regenerates tests.json deterministically from the Python reference solution, cross-checked
against a test of every stretch."""
import json, random, importlib.util, itertools, pathlib

here = pathlib.Path(__file__).parent
spec = importlib.util.spec_from_file_location("solution", here / "solution.py")
mod = importlib.util.module_from_spec(spec); spec.loader.exec_module(mod)

def brute(s):
    out = []
    for size in range(1, len(s) + 1):
        stretches = {s[i:i + size] for i in range(len(s) - size + 1)}
        out += sorted(t for t in stretches if t == t[::-1])
    return out


for n in range(1, 8):
    for p in itertools.product("abc", repeat=n):
        assert mod.Solution().mirrorTunes("".join(p)) == brute("".join(p)), p


def case(id, hidden, s, explanation=None):
    got = mod.Solution().mirrorTunes(s)
    assert got == brute(s) and len(got) <= len(s), id
    t = {"id": id, "hidden": hidden, "ctorArgs": [], "calls": [{"method": "mirrorTunes", "args": [s]}], "expected": [got]}
    if explanation: t["explanation"] = explanation
    return t


def rand(rng, n, letters):
    return "".join(rng.choice(letters) for _ in range(n))


rng = random.Random(11)
half = rand(rng, 60, "xyz")
fib = ["b", "a"]
for _ in range(13): fib.append(fib[-1] + fib[-2])
tests = [
    case("s1", False, "pepper", "Three single notes, then pp, pep and eppe. The note p occurs three times but is listed once."),
    case("s2", False, "dadada", "dad and ada both occur twice and are listed once. adada and dadad have five notes. The whole strip is not a mirror tune, since it starts with d and ends with a."),
    case("s3", False, "zyx", "No two notes are equal, so only the single notes sound the same in both directions."),
    case("h-one", True, "q"),
    case("h-two-same", True, "gg"),
    case("h-two-different", True, "hg"),
    case("h-even-only", True, "abccba"),
    case("h-alphabet", True, "thequickbrownfoxjumpsoverthelazydog"),
    case("h-same-note", True, "a" * 250),
    case("h-one-break", True, "a" * 100 + "b" + "a" * 120),
    case("h-mirrored", True, half + half[::-1]),
    case("h-alternating", True, "ab" * 120),
    case("h-rand-0", True, rand(rng, 30, "ab")),
    case("h-rand-1", True, rand(rng, 200, "abc")),
    case("h-rand-2", True, rand(rng, 1000, "abcdefghijklmnopqrstuvwxyz")),
    case("h-layered", True, fib[12]),
    case("h-large", True, rand(rng, 1000, "ab")),
]
(here / "tests.json").write_text(json.dumps(tests, separators=(",", ":")) + "\n")
print(len(tests), "tests")
