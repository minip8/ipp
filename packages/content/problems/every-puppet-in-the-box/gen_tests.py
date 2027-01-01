"""Regenerates tests.json deterministically from the Python reference solution, cross-checked
against trying every set of parts of the right size."""
import json, random, importlib.util, pathlib
from itertools import combinations
from math import comb

here = pathlib.Path(__file__).parent
spec = importlib.util.spec_from_file_location("solution", here / "solution.py")
mod = importlib.util.module_from_spec(spec); spec.loader.exec_module(mod)

def brute(parts, clashes):
    kinds = {k for k, _ in parts}
    bad = [set(c) for c in clashes]
    out = []
    for some in combinations(sorted(map(tuple, parts)), len(kinds)):
        names = [n for _, n in some]
        if {k for k, _ in some} == kinds and not any(b <= set(names) for b in bad): out.append(names)
    return sorted(out)


def case(id, hidden, parts, clashes, explanation=None):
    names = [n for _, n in parts]
    assert 1 <= len(parts) <= 20 and len(set(names)) == len(names) and len(clashes) <= 100, id
    assert all(w.isascii() and w.isalpha() and w.islower() and len(w) <= 10 for p in parts for w in p), id
    assert all(a != b and a in names and b in names for a, b in clashes), id
    got = mod.Solution().puppets([list(p) for p in parts], [list(c) for c in clashes])
    assert comb(len(parts), len({k for k, _ in parts})) <= 200000 and got == brute(parts, clashes), id
    t = {"id": id, "hidden": hidden, "ctorArgs": [], "calls": [{"method": "puppets", "args": [parts, clashes]}], "expected": [got]}
    if explanation: t["explanation"] = explanation
    return t


KINDS = ["arms", "body", "cape", "ears", "feet", "hat", "nose", "tail", "voice", "wig"]
NAMES = ["ash", "bean", "bell", "birch", "bow", "brick", "button", "cork", "drum", "felt", "fern", "fig", "flute", "glue", "hazel",
         "ivy", "jam", "kite", "lace", "leaf", "moss", "nut", "oak", "pea", "pearl", "plum", "reed", "rope", "shell", "silk", "straw", "tin"]


def rand(rng, sizes, n):
    """A box with sizes[i] parts of one kind each, and n random clashes."""
    kinds = rng.sample(KINDS, len(sizes))
    names = rng.sample(NAMES, sum(sizes))
    parts = [[k, names.pop()] for k, size in zip(kinds, sizes) for _ in range(size)]
    rng.shuffle(parts)
    return parts, [rng.sample([p[1] for p in parts], 2) for _ in range(n)]


rng = random.Random(209)
tests = [
    case("s1", False, [["legs", "stilts"], ["head", "owl"], ["body", "barrel"], ["head", "fox"], ["legs", "boots"], ["body", "sack"]],
         [["owl", "sack"], ["stilts", "barrel"]], "The barrel goes with both heads, but only on boots. The sack goes only with the fox, on boots or on stilts."),
    case("s2", False, [["tail", "rope"], ["tail", "brush"], ["tail", "feather"]], [["rope", "brush"]],
         "There is only one kind, so every part is a puppet. Two parts of the same kind are never used together anyway."),
    case("s3", False, [["head", "cat"], ["body", "box"], ["body", "jar"]], [["jar", "cat"], ["cat", "box"]], "The only head clashes with both bodies."),
    case("h-one-part", True, [["head", "head"]], []),
    case("h-name-like-kind", True, [["head", "body"], ["body", "head"], ["body", "tail"], ["tail", "legs"]], [["tail", "body"]]),
    case("h-prefix-names", True, [["b", "aa"], ["b", "a"], ["ab", "ba"], ["ab", "b"], ["a", "z"], ["a", "y"]], []),
    case("h-clash-listed-again", True, [["hat", "x"], ["hat", "y"], ["nose", "p"], ["nose", "q"]], [["x", "p"], ["p", "x"], ["x", "p"]]),
    case("h-one-each", True, *rand(rng, [1] * 10, 0)),
    case("h-first-with-last", True, [["a", "p"], ["a", "q"], ["b", "r"], ["c", "s"], ["d", "t"], ["d", "u"]], [["u", "p"], ["q", "t"]]),
]
for i, a in enumerate([([3, 2, 4], 2), ([2, 2, 2, 2], 4), ([5, 1, 3, 2], 6), ([4, 4, 4, 4], 12), ([3, 3, 3, 3, 3], 30)]):
    tests.append(case(f"h-rand-{i}", True, *rand(rng, *a)))
tests.append(case("h-two-kinds", True, *rand(rng, [10, 10], 40)))
tests.append(case("h-no-clash", True, *rand(rng, [5, 5, 5, 5], 0)))
tests.append(case("h-most", True, *rand(rng, [3, 3, 3, 3, 3, 3, 2], 1)))
(here / "tests.json").write_text(json.dumps(tests, separators=(",", ":")) + "\n")
print(len(tests), "tests")
