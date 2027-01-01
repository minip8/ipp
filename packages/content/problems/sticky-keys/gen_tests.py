"""Regenerates tests.json deterministically from the Python reference solution, cross-checked
against a regular expression built from each word, and on tiny texts against every way to press."""
import json, random, re, importlib.util, pathlib
from itertools import product

here = pathlib.Path(__file__).parent
spec = importlib.util.spec_from_file_location("solution", here / "solution.py")
mod = importlib.util.module_from_spec(spec); spec.loader.exec_module(mod)

def by_regex(typed, dictionary):
    out = []
    for w in dictionary:
        if w not in out and re.fullmatch("".join(c + "+" for c in w), typed): out.append(w)
    return out


def by_presses(typed):
    """Every word that can show as typed: each later letter either repeats the one before or is a press."""
    words = set()
    for pressed in product([True, False], repeat=len(typed) - 1):
        if all(p or typed[i] == typed[i + 1] for i, p in enumerate(pressed)):
            words.add(typed[0] + "".join(c for c, p in zip(typed[1:], pressed) if p))
    return words


def case(id, hidden, typed, dictionary, explanation=None):
    got = mod.Solution().possibleWords(typed, list(dictionary))
    if len(typed) <= 60: assert got == by_regex(typed, dictionary), id
    if len(typed) <= 8: assert set(got) == by_presses(typed) & set(dictionary), id
    t = {"id": id, "hidden": hidden, "ctorArgs": [], "calls": [{"method": "possibleWords", "args": [typed, dictionary]}], "expected": [got]}
    if explanation: t["explanation"] = explanation
    return t


def word(rng, n, letters): return "".join(rng.choice(letters) for _ in range(n))


def stick(rng, w, most): return "".join(c * rng.randint(1, most) for c in w)


def near(rng, w, letters):
    """w with one letter doubled, dropped or replaced."""
    i = rng.randrange(len(w))
    return rng.choice([w[:i] + w[i] + w[i:], (w[:i] + w[i + 1:]) or w, w[:i] + rng.choice(letters) + w[i + 1:]])


def rand(rng, n, length, letters, most):
    base = word(rng, length, letters)
    words = [base]
    for _ in range(n - 1): words.append(near(rng, rng.choice(words[-5:] + [base]), letters))
    rng.shuffle(words)
    return stick(rng, base, most), words


rng = random.Random(13)
for _ in range(4000):  # tiny texts, compared but not stored
    case("check", True, word(rng, rng.randint(1, 8), "ab"), [word(rng, rng.randint(1, 6), "ab") for _ in range(8)])

tests = [
    case("s1", False, "bboookk", ["book", "bok", "boook", "booook", "boo", "books"],
         "book, bok and boook need at most two b, three o and two k. booook has too many o, boo leaves the k unexplained, and books has an s."),
    case("s2", False, "annna", ["ana", "anna", "ana", "an", "aana", "nana"],
         "ana is listed twice and returned once. an misses the last a. aana needs two presses of a at the start, where only one a is shown."),
    case("s3", False, "cat", ["cart", "ca", "act", "caat"], "Every letter is shown once, so the only possible word is cat, and it is not in the dictionary."),
    case("h-one-letter", True, "z", ["z", "zz", "y", "z"]),
    case("h-one-run", True, "aaaa", ["aaaaa", "aaaa", "a", "aaa", "b", "aab", "aa", "a"]),
    case("h-separate-runs", True, "aabbaa", ["abba", "aabb", "aba", "ab", "ba", "abab", "aabbaa", "aaabba", "baab", "abbaaa", "aaaabb"]),
    case("h-prefixes", True, "ssttoopp", ["s", "st", "sto", "stop", "stopp", "stops", "top", "sstop", "stoop", "stp"]),
]
for i, a in enumerate([(12, 4, "ab", 2), (40, 6, "abc", 3), (150, 12, "abcd", 3), (400, 25, "ab", 2)]):
    tests.append(case(f"h-rand-{i}", True, *rand(rng, *a)))
tests.append(case("h-long-words", True, *rand(rng, 10, 5000, "abcdefgh", 2)))
typed = stick(rng, word(rng, 5000, "abc"), 3)[:9999]
tests.append(case("h-many-short", True, typed, [typed[:rng.randint(1, 9)] for _ in range(10000)]))
tests.append(case("h-many-fit", True, "a" * 3000 + "b" * 3000 + "c" * 3000,
                  ["a" * rng.randint(1, 5) + "b" * rng.randint(1, 4) + "c" * rng.randint(1, 4) for _ in range(9000)]))
(here / "tests.json").write_text(json.dumps(tests, separators=(",", ":")) + "\n")
print(len(tests), "tests", [len(t["expected"][0]) for t in tests])
