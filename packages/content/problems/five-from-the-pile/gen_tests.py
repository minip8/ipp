"""Regenerates tests.json deterministically from the Python reference solution, cross-checked
against naming and comparing every choice of five cards."""
import json, random, importlib.util, pathlib
from collections import Counter
from itertools import combinations

here = pathlib.Path(__file__).parent
spec = importlib.util.spec_from_file_location("solution", here / "solution.py")
mod = importlib.util.module_from_spec(spec); spec.loader.exec_module(mod)

RANKS = ["2", "3", "4", "5", "6", "7", "8", "9", "10", "J", "Q", "K", "A"]
NAMES = ["high card", "pair", "two pairs", "three of a kind", "straight", "flush", "full house", "four of a kind", "straight flush"]
SHAPES = {(2, 1, 1, 1): 1, (2, 2, 1): 2, (3, 1, 1): 3, (3, 2): 6, (4, 1): 7}
DECK = [r + s for r in RANKS for s in "SHDC"]
VALUE = {c: (RANKS.index(c[:-1]), "CDHS".index(c[-1])) for c in DECK}


def name_five(five):
    """(strength, ranks as written, suits as written, cards as written)"""
    values = [VALUE[c] for c in five]
    count = Counter(r for r, _ in values)
    order = sorted(range(5), key=lambda i: (count[values[i][0]], values[i]), reverse=True)
    kind = SHAPES.get(tuple(sorted(count.values(), reverse=True)), 0)
    ranks = [values[i][0] for i in order]
    if kind == 0:
        flush = len({s for _, s in values}) == 1
        if ranks == [12, 3, 2, 1, 0]:
            order, ranks = order[1:] + order[:1], [3, 2, 1, 0, -1]
        kind = {(True, True): 8, (True, False): 5, (False, True): 4, (False, False): 0}[flush, ranks[0] - ranks[4] == 4]
    return kind, ranks, [values[i][1] for i in order], [five[i] for i in order]


def brute(pile):
    kind, _, _, cards = max(name_five(five) for five in combinations(pile, 5))
    return [NAMES[kind]] + cards


seen = Counter()


def case(id, hidden, pile, explanation=None, name=None):
    got = mod.Solution().bestFive(list(pile))
    if len(pile) <= 20: assert got == brute(pile), (id, got)
    assert name in (None, got[0]), (id, got)
    seen[got[0]] += 1
    t = {"id": id, "hidden": hidden, "ctorArgs": [], "calls": [{"method": "bestFive", "args": [pile]}], "expected": [got]}
    if explanation: t["explanation"] = explanation
    return t


def rand(rng, n, ranks=RANKS, suits="SHDC"):
    return rng.sample([r + s for r in ranks for s in suits], n)


rng = random.Random(266)
for _ in range(1500):  # not stored: only compares the solution with the brute force
    ranks = rng.sample(RANKS, rng.randint(4, 13))
    suits = rng.choice(["SHDC", "SHDC", "HDC", "SC"])
    pile = rand(rng, rng.randint(5, min(9, len(ranks) * len(suits))), ranks, suits)
    assert mod.Solution().bestFive(list(pile)) == brute(pile), pile

tests = [
    case("s1", False, ["9D", "KH", "9S", "4C", "KC", "4S", "JD"],
         "Kings and nines are the two highest pairs, and the jack is the highest other card.", "two pairs"),
    case("s2", False, ["8C", "AD", "3H", "5D", "2S", "4D", "5H"],
         "The ace stands below the two. Both fives fit, and hearts come before diamonds.", "straight"),
    case("s3", False, ["AH", "10H", "QH", "4H", "JH", "KS", "10S", "9H"],
         "A, K, Q, J, 10 is a straight, but not in one suit. Six cards are hearts, and the flush takes the five highest.", "flush"),
    case("h-five-high-card", True, ["2C", "10D", "7H", "AS", "JC"], name="high card"),
    case("h-around-the-ace", True, ["2C", "AD", "KH", "QS", "JC", "3D"], name="high card"),
    case("h-pair", True, ["6D", "6C", "QH", "3S", "10C", "9D", "4H"], name="pair"),
    case("h-third-pair-kicker", True, ["QD", "QC", "8H", "8S", "10C", "10D", "3H"], name="two pairs"),
    case("h-three-pairs-and-high", True, ["3D", "AC", "5H", "3S", "7C", "5D", "7H"], name="two pairs"),
    case("h-two-triples", True, ["5D", "JC", "5H", "JS", "5S", "JD", "AC"], name="full house"),
    case("h-triple-two-pairs", True, ["4D", "4C", "4H", "KS", "KD", "9C", "9D"], name="full house"),
    case("h-four-and-triple", True, ["7D", "7C", "7H", "7S", "QS", "QD", "QH", "KC"], name="four of a kind"),
    case("h-four-low-kicker-suit", True, ["3C", "3D", "AC", "AD", "AH", "AS", "2H", "3H"], name="four of a kind"),
    case("h-straight-and-flush-apart", True, ["9S", "8D", "7D", "6D", "5C", "2D", "KD"], name="flush"),
    case("h-low-straight-flush", True, ["AC", "9C", "8C", "7C", "6C", "5C", "AD", "AH", "AS"], name="straight flush"),
    case("h-ace-low-loses", True, ["AS", "2S", "3S", "4S", "5S", "6D"], name="straight flush"),
    case("h-six-beats-ace-low", True, ["AS", "2D", "3S", "4H", "5S", "6D"], name="straight"),
    case("h-ace-low-suited", True, ["5D", "AD", "3D", "2D", "4D", "KD", "AS"], name="straight flush"),
    case("h-two-flushes", True, ["AC", "AH", "JC", "JH", "9C", "9H", "6C", "6H", "3H", "4C"], name="flush"),
    case("h-equal-flushes", True, [r + s for s in "CD" for r in ("2", "4", "7", "9", "K")], name="flush"),
    case("h-equal-straight-flushes", True, [r + s for r in ("10", "9", "8", "7", "6") for s in "DHC"], name="straight flush"),
    case("h-repeats-in-straight", True, ["9C", "8D", "8H", "7C", "6S", "5C", "9D"], name="straight"),
    case("h-full-deck", True, sorted(DECK), name="straight flush"),
]
for i, (name, n) in enumerate([("three of a kind", 8), ("full house", 9), ("straight", 10), ("flush", 11), ("two pairs", 9),
                               ("four of a kind", 14), ("straight flush", 18)]):
    for _ in range(3000):
        pile = rand(rng, n)
        if mod.Solution().bestFive(list(pile))[0] == name: break
    tests.append(case(f"h-rand-{i}", True, pile, name=name))
tests.append(case("h-large", True, rand(rng, 40, RANKS[:-2])))
assert set(seen) == set(NAMES), seen
(here / "tests.json").write_text(json.dumps(tests, separators=(",", ":")) + "\n")
print(len(tests), "tests")
