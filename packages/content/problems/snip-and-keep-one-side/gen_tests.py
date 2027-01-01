"""Regenerates tests.json deterministically from the Python reference solution, cross-checked
against cutting every letter and keeping either side."""
import functools, itertools, json, random, importlib.util, pathlib

here = pathlib.Path(__file__).parent
spec = importlib.util.spec_from_file_location("solution", here / "solution.py")
mod = importlib.util.module_from_spec(spec); spec.loader.exec_module(mod)

@functools.lru_cache(maxsize=None)
def brute(strip):
    return max((strip[i] + max(brute(strip[:i]), brute(strip[i + 1:])) for i in range(len(strip))), default="")


def case(id, hidden, strip, explanation=None):
    assert 1 <= len(strip) <= 10**5 and all("a" <= c <= "z" for c in strip), id
    got = mod.Solution().bestWord(strip)
    if len(strip) <= 60: assert got == brute(strip), id
    t = {"id": id, "hidden": hidden, "ctorArgs": [], "calls": [{"method": "bestWord", "args": [strip]}], "expected": [got]}
    if explanation: t["explanation"] = explanation
    return t


def rand(rng, n, letters):
    return "".join(rng.choices(letters, k=n))


def nested(rng, letters, copies):
    """Pieces that all start out alike: each letter separates pieces made of the earlier ones."""
    if not letters: return ""
    parts = [nested(rng, letters[:-1], copies) for _ in range(rng.choice(copies) + 1)]
    return letters[-1].join(parts)


for n in range(1, 8):
    for s in itertools.product("abc", repeat=n): assert mod.Solution().bestWord("".join(s)) == brute("".join(s)), s

rng = random.Random(94)
for _ in range(300):
    s = rand(rng, rng.randint(8, 16), "abcde")
    assert mod.Solution().bestWord(s) == brute(s), s

tests = [
    case("s1", False, "dbdacb", "The cuts in the table. No word can start with three `d`, and after `dd` the pieces that can be left are nothing, `b` or `acb`."),
    case("s2", False, "tmtnatt", "All four `t` can be cut in such an order that `na` is left, which then gives `n` and `a`."),
    case("s3", False, "abc", "Cut `c` and keep the left piece, then do the same with `b`."),
    case("h-one", True, "q"),
    case("h-all-equal", True, "kkkkkkkk"),
    case("h-falling", True, "zyxwvutsrqponmlkjihgfedcba"),
    case("h-same-latest-letter", True, "zmambzmbmazmzmm"),
    case("h-more-copies-win", True, "ynmmynnaynbn"),
    case("h-first-gap", True, "gfzaazbz"),
    case("h-long-gap-loses", True, "waaaaaaaaaawbwaaaw"),
]
for i, (n, letters) in enumerate([(20, "ab"), (40, "abcd"), (60, "abc"), (60, "abcdefghijklmnopqrstuvwxyz"), (2000, "abcdef")]):
    tests.append(case(f"h-rand-{i}", True, rand(rng, n, letters)))
tests.append(case("h-nested", True, nested(rng, "abcdefghi", [1, 2, 3])))
tests.append(case("h-nested-deep", True, nested(rng, "abcdefghijklmn", [1])))
tests.append(case("h-two-letters", True, "ba" * 6000))
tests.append(case("h-large", True, rand(rng, 10**5, "abcdefghijklmnopqrstuvwxyz")))
(here / "tests.json").write_text(json.dumps(tests, separators=(",", ":")) + "\n")
print(len(tests), "tests", [(len(t["calls"][0]["args"][0]), t["expected"][0][:20]) for t in tests])
