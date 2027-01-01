"""Regenerates tests.json deterministically from the Python reference solution, cross-checked
against the set of all labels of a word, one for each choice of letters to keep."""
import json, random, importlib.util, itertools, pathlib

here = pathlib.Path(__file__).parent
spec = importlib.util.spec_from_file_location("solution", here / "solution.py")
mod = importlib.util.module_from_spec(spec); spec.loader.exec_module(mod)

def make(word, keep):
    parts = [(k, [c for c, _ in g]) for k, g in itertools.groupby(zip(word, keep), key=lambda p: p[1])]
    return "".join("".join(cs) if k else str(len(cs)) for k, cs in parts)


def labels(word):
    return {make(word, keep) for keep in itertools.product([True, False], repeat=len(word))}


def case(id, hidden, word, label, explanation=None):
    got = mod.Solution().fits(word, label)
    if len(word) <= 12: assert got == (label in labels(word)), id
    t = {"id": id, "hidden": hidden, "ctorArgs": [], "calls": [{"method": "fits", "args": [word, label]}], "expected": [got]}
    if explanation: t["explanation"] = explanation
    return t


rng = random.Random(408)
for word in ("a", "ab", "aba", "abab", "aabba"):  # every short label, checked only
    every = labels(word)
    for n in range(1, 6):
        for l in itertools.product("ab0123", repeat=n): assert mod.Solution().fits(word, "".join(l)) == ("".join(l) in every)
for _ in range(300):  # longer words, with one character of a right label changed
    word = "".join(rng.choice("ab") for _ in range(11))
    l = list(make(word, [rng.random() < 0.3 for _ in word]))
    l[rng.randrange(len(l))] = rng.choice("ab0123456789")
    case("check", True, word, "".join(l))

word = "".join(rng.choice("abcdefghijklmnopqrstuvwxyz") for _ in range(20000))
keep, kept = [], True
while len(keep) < len(word): keep += [kept] * rng.randint(1, 15); kept = not kept
big = make(word, keep[:len(word)])
last = max(i for i, c in enumerate(big) if c.isalpha())
tests = [
    case("s1", False, "millyard", "m5rd", "m, then the five letters i, l, l, y, a, then r and d."),
    case("s2", False, "millyard", "m6rd", "After m and six letters only d is left, which is not r."),
    case("s3", False, "harbourfront", "10nt", "Ten letters, then n and t: the word has twelve."),
    case("h-zero-alone", True, "quay", "q0uay"),
    case("h-leading-zero", True, "millyard", "m05rd"),
    case("h-zero-at-end", True, "quay", "quay0"),
    case("h-all-skipped", True, "harbourfront", "12"),
    case("h-one-too-many", True, "harbourfront", "13"),
    case("h-word-left-over", True, "quayside", "quay"),
    case("h-label-left-over", True, "quay", "quayside"),
    case("h-past-end-then-letter", True, "quay", "q4y"),
    case("h-exact-end-then-letter", True, "quay", "q3y"),
    case("h-digits-apart", True, "dock", "12k"),
    case("h-no-numbers", True, "dock", "dock"),
    case("h-wraps-32-bits", True, "dock", "d4294967298k"),
    case("h-wraps-64-bits", True, "dock", "d18446744073709551618k"),
    case("h-hundred-digits", True, "dock", "d" + "9" * 100),
    case("h-large", True, word, big),
    case("h-large-last-letter", True, word, big[:last] + ("a" if big[last] != "a" else "b") + big[last + 1:]),
    case("h-large-plain", True, "ab" * 15000, "ab" * 15000),
]
(here / "tests.json").write_text(json.dumps(tests, separators=(",", ":")) + "\n")
print(len(tests), "tests")
