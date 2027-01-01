"""Regenerates tests.json deterministically from the Python reference solution, cross-checked
against trying every set of parentheses to remove."""
import json, random, importlib.util, itertools, pathlib

here = pathlib.Path(__file__).parent
spec = importlib.util.spec_from_file_location("solution", here / "solution.py")
mod = importlib.util.module_from_spec(spec); spec.loader.exec_module(mod)


def matches(text):
    text = "".join(c for c in text if c in "()")
    while "()" in text: text = text.replace("()", "")
    return not text


def brute(message):
    spots = [i for i, c in enumerate(message) if c in "()"]
    for count in range(len(spots) + 1):
        ways = []
        for gone in itertools.combinations(spots, count):
            text = "".join(c for i, c in enumerate(message) if i not in gone)
            if matches(text): ways.append(([i not in gone for i in spots], text))
        if ways: return max(ways)[1]


def case(id, hidden, message, explanation=None):
    assert 1 <= len(message) <= 10**5 and set(message) <= set("abcdefghijklmnopqrstuvwxyz :()"), id
    got = mod.Solution().repair(message)
    assert matches(got), id
    if sum(c in "()" for c in message) <= 12: assert got == brute(message), id
    t = {"id": id, "hidden": hidden, "ctorArgs": [], "calls": [{"method": "repair", "args": [message]}], "expected": [got]}
    if explanation: t["explanation"] = explanation
    return t


def rand(rng, n, letters, opening):
    """About `letters` of the characters are no parentheses, and `opening` of the parentheses are `(`."""
    return "".join(rng.choice("abcdefgh :") if rng.random() < letters else "(" if rng.random() < opening else ")"
                   for _ in range(n))


rng = random.Random(5)
tests = [
    case("s1", False, "bring tea :) (and cake (lemon)", "The `)` of the smiley goes, and of the two `(` after it the earlier one is kept."),
    case("s2", False, "hm :( (no)) :)", "There are two `(` and three `)`. Removing the last `)` is enough, and it keeps all the earlier parentheses."),
    case("s3", False, ":) :(", "Neither has a partner on the right side, so both are removed."),
    case("h-none", True, "see you at six"),
    case("h-fine", True, "(a (b) (c (d)))"),
    case("h-empty-result", True, ")"),
    case("h-all-open", True, "((((("),
    case("h-both-sides", True, "a)b)(c(d(e)f"),
    case("h-late-pair", True, "((a)(b)"),
    case("h-deep-surplus", True, "(a(b(c(d(e)f)g"),
    case("h-surplus-after-pairs", True, "()(())x)(()((y)"),
]
for i in range(600): case(f"check-{i}", True, rand(rng, rng.randint(1, 11), rng.choice([0.1, 0.4]), rng.choice([0.4, 0.5, 0.6])))
for i, (n, letters, opening) in enumerate([(20, 0.5, 0.5), (60, 0.3, 0.6), (400, 0.3, 0.45), (3000, 0.2, 0.5)]):
    tests.append(case(f"h-rand-{i}", True, rand(rng, n, letters, opening)))
tests.append(case("h-large", True, rand(rng, 15000, 0.1, 0.45) + rand(rng, 15000, 0.1, 0.55)))
tests.append(case("h-large-open", True, "(" * 99990 + "a)b)c)d)e)"))
assert [t["expected"][0] for t in tests[:3]] == ["bring tea : (and cake lemon)", "hm :( (no)) :", ": :"]
(here / "tests.json").write_text(json.dumps(tests, separators=(",", ":")) + "\n")
print(len(tests), "tests", [t["expected"][0][:30] for t in tests])
