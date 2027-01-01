"""Regenerates tests.json deterministically from the Python reference solution, cross-checked
against every subset of the words."""
import json, random, importlib.util, pathlib
from itertools import combinations

here = pathlib.Path(__file__).parent
spec = importlib.util.spec_from_file_location("solution", here / "solution.py")
mod = importlib.util.module_from_spec(spec); spec.loader.exec_module(mod)
ABC = "abcdefghijklmnopqrstuvwxyz"

def brute(words):
    best = (0, [])
    for k in range(1, len(words) + 1):
        for some in combinations(range(len(words)), k):
            text = "".join(words[i] for i in some)
            if len(set(text)) == len(text): best = min(best, (-len(text), list(some)))
    return best[1]


def case(id, hidden, words, explanation=None):
    got = mod.Solution().chooseWords(list(words))
    text = "".join(words[i] for i in got)
    assert len(set(text)) == len(text) and got == sorted(set(got)) and 1 <= len(words) <= 40 and all(1 <= len(w) <= 30 for w in words), id
    if len(words) <= 12: assert got == brute(words), id
    t = {"id": id, "hidden": hidden, "ctorArgs": [], "calls": [{"method": "chooseWords", "args": [words]}], "expected": [got]}
    if explanation: t["explanation"] = explanation
    return t


def rand(rng, n, letters, sizes, repeats=0.0):
    return ["".join(rng.choices(ABC[:letters], k=s) if rng.random() < repeats else rng.sample(ABC[:letters], s))
            for s in rng.choices(sizes, k=n)]


def pairs(block, blocks):
    """Every pair of letters inside each block of letters: an odd block always leaves a letter unused."""
    return [ABC[block * b + i] + ABC[block * b + j] for i, j in combinations(range(block), 2) for b in range(blocks)]


rng = random.Random(21)
for _ in range(400):
    case("check", True, rand(rng, rng.randint(1, 9), rng.randint(5, 12), [1, 2, 3, 4, 5], 0.15))
split = rng.sample(ABC, 26)
tests = [
    case("s1", False, ["plum", "kiosk", "haze", "stick", "lump"], "13 tiles, as in the text above. \"lump\" has the same letters as \"plum\" but a larger index."),
    case("s2", False, ["chunky", "hut", "nick", "yard"],
         "\"chunky\" has a letter in common with each of the other words, so it would stand alone with 6 tiles. The other three fit together and use 3 + 4 + 4 = 11."),
    case("s3", False, ["noon", "level", "aa"], "Every word contains some letter twice, so none can be put up."),
    case("h-one-letter", True, ["q"]),
    case("h-too-long", True, ["abcdefghijklmnopqrstuvwxyzabcd", "zz", "zap"]),
    case("h-tie-first-index", True, ["ab", "cd", "bc", "ad", "abcd", "dcba"]),
    case("h-tie-later-index", True, ["abc", "de", "fg", "df", "eg", "defg"]),
    case("h-long-wins", True, ["ax", "by", "cz", "abcdefgh", "dw", "xyz"]),
    case("h-same-word", True, ["note"] * 20 + ["tone"] * 20),
    case("h-all-letters", True, ["the", "quick", "brown", "fox", ABC, "jumps"]),
    case("h-single-letters", True, rng.sample(ABC, 26) + rng.sample(ABC, 14)),
    case("h-pairs-of-three", True, pairs(3, 8)),
    case("h-pairs-of-five", True, pairs(5, 4)),
    case("h-two-sides", True, [rng.choice(split[:9]) + rng.choice(split[9:]) for _ in range(40)]),
]
for i, a in enumerate([(12, 14, [2, 3, 4, 5], 0.2), (12, 26, [3, 4, 5, 6, 7], 0.1), (25, 20, [2, 3, 4], 0.1), (40, 26, [3], 0), (40, 26, [4, 5, 6, 7, 8], 0.1), (40, 26, [1, 2], 0), (40, 24, [2, 3, 9, 10], 0)]):
    tests.append(case(f"h-rand-{i}", True, rand(rng, *a)))
(here / "tests.json").write_text(json.dumps(tests, separators=(",", ":")) + "\n")
print(len(tests), "tests")
