"""Regenerates tests.json deterministically from the Python reference solution, cross-checked
against counting the letters of every word on every call."""
import json, random, importlib.util, pathlib
from collections import Counter
from string import ascii_lowercase as ABC

here = pathlib.Path(__file__).parent
spec = importlib.util.spec_from_file_location("solution", here / "solution.py")
mod = importlib.util.module_from_spec(spec); spec.loader.exec_module(mod)

def brute(words, points, queries):
    out = []
    for q in queries:
        found, high = "", -1
        for w in sorted(words):  # alphabetical, so the first with a score wins a tie
            if Counter(w) != Counter(q): continue
            score = 0
            for start in range(len(w)):  # a letter on square i is in i of the suffixes
                score += sum(points[ABC.index(c)] for c in w[start:])
            if score > high: found, high = w, score
        out.append(found)
    return out


def case(id, hidden, words, points, queries, explanation=None):
    o = mod.AnagramBook(list(words), list(points))
    got = [o.best(q) for q in queries]
    if len(words) * len(queries) <= 20000: assert got == brute(words, points, queries), id
    t = {"id": id, "hidden": hidden, "ctorArgs": [words, points], "calls": [{"method": "best", "args": [q]} for q in queries], "expected": got}
    if explanation: t["explanation"] = explanation
    return t


def worth(**p): return [p.get(c, 0) for c in ABC]


def shuffled(rng, w): return "".join(rng.sample(w, len(w)))


def rand(rng, n, calls, groups, length, letters, most):
    bases = ["".join(rng.choice(letters) for _ in range(rng.randint(1, length))) for _ in range(groups)]
    words = [shuffled(rng, rng.choice(bases)) for _ in range(n)]
    queries = [shuffled(rng, rng.choice(bases)) if rng.random() < 0.9 else "".join(rng.choice(letters) for _ in range(length)) for _ in range(calls)]
    return words, [rng.randint(0, most) for _ in range(26)], queries


rng = random.Random(17)
for _ in range(1500):  # small books, compared but not stored
    case("check", True, *rand(rng, rng.randint(1, 10), 5, rng.randint(1, 3), 5, "abc", rng.randint(0, 3)))

tests = [
    case("s1", False, ["eat", "tea", "ate", "at"], worth(a=1, e=1, t=3), ["tea", "aet", "ta", "tee"],
         "eat scores 12, ate 10 and tea 8. aet is not accepted itself but has the same letters. No word has one t and two e."),
    case("s2", False, ["stop", "pots", "spot", "tops"], worth(s=2, t=2, o=5, p=5), ["tops", "pots", "post"],
         "stop scores 2 + 4 + 15 + 20 = 41, spot 2 + 10 + 15 + 8 = 35, tops 2 + 10 + 15 + 8 = 35 and pots 5 + 10 + 6 + 8 = 29."),
    case("s3", False, ["was", "saw"], worth(a=4, s=1, w=1), ["saw", "aws", "sas"],
         "was and saw both score 1 + 8 + 3 = 12, so the alphabetically smaller one is returned. sas has two s and no w."),
    case("h-all-zero", True, ["dcba", "bcda", "a", "bacd", "cabd"], [0] * 26, ["abcd", "a", "b", "dcba"]),
    case("h-repeated-letters", True, ["aab", "abb", "aba", "bab", "baa", "ab"], worth(a=1, b=2), ["aab", "bba", "ab", "ba", "aabb", "b"]),
    case("h-listed-twice", True, ["no", "on", "no", "on", "no"], worth(n=7, o=3), ["on", "no", "non"]),
    case("h-count-keys", True, ["a" * 11 + "b", "a" + "b" * 11, "b" * 12, "a" * 12], worth(a=1, b=1),
         ["b" + "a" * 11, "b" * 11 + "a", "a" * 12, "b" * 12, "a" * 6 + "b" * 6]),
    case("h-longest", True, ["z" * 30, "y" + "z" * 29, "z" * 29 + "y"], [100] * 25 + [99], ["z" * 30, "z" * 10 + "y" + "z" * 19, "z" * 29]),
]
for i, a in enumerate([(20, 20, 4, 4, "abc", 2), (100, 100, 20, 6, "abcde", 5), (150, 120, 6, 8, "aeinrst", 100), (150, 100, 40, 30, ABC, 100)]):
    tests.append(case(f"h-rand-{i}", True, *rand(rng, *a)))
tests.append(case("h-large", True, *rand(rng, 4000, 2000, 1500, 9, ABC, 100)))
tests.append(case("h-large-one-group", True, [shuffled(rng, "painters") for _ in range(4000)], [rng.randint(0, 100) for _ in ABC],
                  [shuffled(rng, "painters") for _ in range(2000)]))
(here / "tests.json").write_text(json.dumps(tests, separators=(",", ":")) + "\n")
print(len(tests), "tests", [t["expected"][:4] for t in tests])
