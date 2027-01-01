"""Regenerates tests.json deterministically from the Python reference solution, cross-checked
against every stretch and every cut."""
import json, random, importlib.util, pathlib

here = pathlib.Path(__file__).parent
spec = importlib.util.spec_from_file_location("solution", here / "solution.py")
mod = importlib.util.module_from_spec(spec); spec.loader.exec_module(mod)

def brute(s):
    n = len(s)
    pieces = [[frozenset(s[i:j]) if i < j else None for j in range(n + 1)] for i in range(n)]
    return sum(pieces[i][j] == pieces[j][k] for i in range(n) for j in range(i + 1, n) for k in range(j + 1, n + 1))


def case(id, hidden, s, explanation=None):
    got = mod.Solution().countCuts(s)
    if len(s) <= 100: assert got == brute(s), id
    t = {"id": id, "hidden": hidden, "ctorArgs": [], "calls": [{"method": "countCuts", "args": [s]}], "expected": [got]}
    if explanation: t["explanation"] = explanation
    return t


rng = random.Random(5)
letters = "abcdefghijklmnopqrstuvwxyz"
word = lambda n, k: "".join(rng.choice(letters[:k]) for _ in range(n))

def drift(n, k, stay):
    """Stretches of `stay` beads, each using its own k colours."""
    return "".join("".join(rng.choice(some) for _ in range(stay)) for some in (rng.sample(letters, k) for _ in range(n // stay)))


for _ in range(300):
    s = word(rng.randint(1, 14), rng.randint(1, 5))
    assert mod.Solution().countCuts(s) == brute(s), s

tests = [
    case("s1", False, "abba", "b|b and ab|ba."),
    case("s2", False, "aaa", "a|a in two places, a|aa and aa|a."),
    case("s3", False, "abcacb", "Only abc|acb, which is the whole row."),
    case("h-one", True, "z"),
    case("h-two-same", True, "zz"),
    case("h-two-different", True, "az"),
    case("h-alphabet", True, letters),
    case("h-mirror", True, letters + letters[::-1]),
    case("h-twice", True, letters * 2),
    case("h-runs", True, "aaaabbbbaaaacccbbbaaac"),
]
for i, (n, k) in enumerate([(12, 2), (30, 3), (60, 5), (100, 8), (100, 2)]):
    tests.append(case(f"h-rand-{i}", True, word(n, k)))
n = 50000
tests += [
    case("h-large-one-colour", True, "q" * n),
    case("h-large", True, word(n, 26)),
    case("h-large-drift", True, drift(n, 4, 100)),
    case("h-large-mirror", True, (letters + letters[::-1]) * (n // 52)),
]
(here / "tests.json").write_text(json.dumps(tests, separators=(",", ":")) + "\n")
print(len(tests), "tests")
