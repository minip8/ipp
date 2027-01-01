"""Regenerates tests.json deterministically from the Python reference solution, cross-checked
against following every possible match forwards from each start."""
import json, random, importlib.util, pathlib

here = pathlib.Path(__file__).parent
spec = importlib.util.spec_from_file_location("solution", here / "solution.py")
mod = importlib.util.module_from_spec(spec); spec.loader.exec_module(mod)


def brute(words, line, gap):
    starts = []
    for i, word in enumerate(words):
        here_now = {i} if word == line[0] else set()
        for want in line[1:]:
            here_now = {q for p in here_now for q in range(p + 1, min(len(words), p + gap + 1)) if words[q] == want}
        if here_now: starts.append(i)
    return starts


def case(id, hidden, words, line, gap, explanation=None):
    assert 1 <= len(words) <= 10**5 and 1 <= len(line) <= 10 and 1 <= gap <= 10**5, id
    assert all(1 <= len(w) <= 20 and w.isascii() and w.isalpha() and w.islower() for w in words + line), id
    got = mod.Solution().lineStarts(list(words), list(line), gap)
    if len(words) <= 400: assert got == brute(words, line, gap), id
    t = {"id": id, "hidden": hidden, "ctorArgs": [], "calls": [{"method": "lineStarts", "args": [words, line, gap]}], "expected": [got]}
    if explanation: t["explanation"] = explanation
    return t


def rand(rng, n, m, letters, gap):
    return [rng.choice(letters) for _ in range(n)], [rng.choice(letters) for _ in range(m)], gap


rng = random.Random(60)
tests = [
    case("s1", False, "row boat the boat go home row home boat".split(), ["row", "boat", "home"], 3,
         "Indices 0, 3 and 5 are 3 and 2 apart. After the \"row\" at 6 there is a \"boat\" at 8, but no \"home\" after that."),
    case("s2", False, "la la oh la la oh oh la".split(), ["la", "la", "la"], 2,
         "From 0 the indices 0, 1, 3 work, and from 1 the indices 1, 3, 4. From 3 the third \"la\" would be at 7, which is 3 after the one at 4."),
    case("s3", False, "sing low sing high sing".split(), ["sing"], 1, "The line has one word, so it can start wherever that word stands."),
    case("h-one-word-book", True, ["hey"], ["hey"], 1),
    case("h-line-longer", True, ["hey", "hey"], ["hey", "hey", "hey"], 10**5),
    case("h-none", True, "down by the river".split(), ["river", "down"], 100),
    case("h-gap-exact", True, "a x x b a x x x b a b".split(), ["a", "b"], 3),
    case("h-adjacent", True, "a b a b b a a b a".split(), ["a", "b", "a"], 1),
    case("h-far-is-wrong", True, "a b c b".split(), ["a", "b", "c"], 3),
    case("h-prefixes", True, "sun sunny su sun sunn sunny".split(), ["sun", "sunny"], 2),
]
for i, a in enumerate([(12, 3, "ab", 2), (60, 4, "abc", 3), (200, 5, "abcd", 6), (400, 10, "ab", 2), (400, 6, "abcdef", 9), (400, 3, "abcdefghij", 15)]):
    tests.append(case(f"h-rand-{i}", True, *rand(rng, *a)))
# The line's last word stands only near the front, so scanning `gap` places for it mostly fails.
words = ["a"] * 24000
words[700] = words[1500] = "b"
tests.append(case("h-large-rare-end", True, words, ["a"] * 9 + ["b"], 11000))
tests.append(case("h-large", True, *rand(rng, 12000, 10, "abcde", 7)))
(here / "tests.json").write_text(json.dumps(tests, separators=(",", ":")) + "\n")
print(len(tests), "tests")
