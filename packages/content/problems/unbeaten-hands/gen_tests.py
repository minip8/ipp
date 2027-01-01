"""Regenerates tests.json deterministically from the Python reference solution, cross-checked
against comparing every pair of hands with the rules written out kind by kind."""
import json, random, importlib.util, pathlib

here = pathlib.Path(__file__).parent
spec = importlib.util.spec_from_file_location("solution", here / "solution.py")
mod = importlib.util.module_from_spec(spec); spec.loader.exec_module(mod)

RANKS, SUITS = "23456789TJQKA", "CDHS"
DECK = [r + s for r in RANKS for s in SUITS]
RUNS = [set("A2345")] + [set(RANKS[i:i + 5]) for i in range(9)]


def describe(hand):
    """(kind, groups of ranks in the order in which they are compared)"""
    ranks = [c[0] for c in hand]
    of = {n: [r for r in reversed(RANKS) if ranks.count(r) == n] for n in (4, 3, 2, 1)}
    run = RUNS.index(set(ranks)) if set(ranks) in RUNS else -1
    suited = any(all(c[1] == s for c in hand) for s in SUITS)
    if run >= 0: return (1 if suited else 5), [run]
    if of[4]: kind = 2
    elif of[3] and of[2]: kind = 3
    elif suited: kind = 4
    elif of[3]: kind = 6
    else: kind = 9 - len(of[2])
    return kind, [RANKS.index(r) for n in (4, 3, 2, 1) for r in of[n]]


def beats(a, b):
    if a[0] != b[0]: return a[0] < b[0]
    for x, y in zip(a[1], b[1]):
        if x != y: return x > y
    return False


def brute(hands):
    d = [describe(h) for h in hands]
    return [i for i, a in enumerate(d) if not any(beats(b, a) for b in d)]


def case(id, hidden, hands, explanation=None):
    hands = [h.split() if isinstance(h, str) else h for h in hands]
    assert all(len(set(h)) == 5 and set(h) <= set(DECK) for h in hands), id
    got = mod.Solution().unbeaten([list(h) for h in hands])
    assert got == brute(hands), id
    t = {"id": id, "hidden": hidden, "ctorArgs": [], "calls": [{"method": "unbeaten", "args": [hands]}], "expected": [got]}
    if explanation: t["explanation"] = explanation
    return t


def rand(rng, n, ranks=RANKS, suits=SUITS):
    return [rng.sample([c for c in DECK if c[0] in ranks and c[1] in suits], 5) for _ in range(n)]


def mixed(rng, hand, times):
    """Equally good copies of a hand without a flush: other suits, other card order."""
    out = []
    for _ in range(times):
        to = dict(zip(SUITS, rng.sample(SUITS, 4)))
        out.append(rng.sample([c[0] + to[c[1]] for c in hand.split()], 5))
    return out


rng = random.Random(52)
LADDER = ["7C 5D 4H 3S 2C", "AC KD QH JS 9C", "2C 2D 3H 4S 5C", "AC AD KH QS JC", "3C 3D 2H 2S 4C", "AC AD KH KS QC", "2C 2D 2H 3S 4C", "AC AD AH KS QC",
          "AC 2D 3H 4S 5C", "2C 3D 4H 5S 6C", "TC JD QH KS AC", "2D 3D 4D 5D 7D", "9S JS QS KS AS", "2C 2D 2H 3S 3C", "AC AD AH KS KC", "2C 2D 2H 2S 3C", "AC AD AH AS KC",
          "AH 2H 3H 4H 5H", "2C 3C 4C 5C 6C", "9D TD JD QD KD", "TS JS QS KS AS"]
for i in range(4000): case("check", True, rand(rng, 6, *rng.choice([(RANKS, SUITS), ("23456A", SUITS), ("TJQKA9", "CD"), ("A2345", "CDH"), (RANKS, "H")])))
for a in LADDER:
    for b in LADDER: case("check", True, [a, b])
tests = [
    case("s1", False, ["9H 9C 4D 4S KD", "QS 9D 9S 4C 4H", "KC 4C 9S 4H 9D", "AD AC KS QS JS"],
         "Three hands hold nines and fours, which beats one pair of aces. Hands 0 and 2 have a king as the fifth card, hand 1 only a queen."),
    case("s2", False, ["AS 2D 3C 4H 5S", "6D 2C 3H 5D 4S", "QC KC AD 2S 3D"],
         "Hand 0 is a straight up to the five and hand 1 a straight up to the six. Hand 2 is not a straight, because the ace is in the middle."),
    case("s3", False, ["2H 7H 9H JH KH", "TC TD TH 3S 3C", "9C 9D 9H AS AC", "8S 9S TC JS QS"],
         "A full house beats the flush of hand 0 and the straight of hand 3. Of the two full houses, three tens beat three nines; the aces do not matter."),
    case("h-one-hand", True, ["2C 3D 5H 7S 8C"]),
    case("h-one-of-each", True, LADDER[:-1][::-1]),
    case("h-wheel-flush", True, ["AH 2H 3H 4H 5H", "6C 2C 3C 4C 5C", "AS AC AD AH KS", "KD AD 2D 3D 4D"]),
    case("h-wheel-only", True, ["5C 4D 3H 2S AC", "AD AC AH KS QC", "3C 2D AH 5S 4C"]),
    case("h-wrap", True, ["JC QD KH AS 2C", "KC AD 2H 3S 4C", "QC KD AH 2S 3C", "AC KS QH JD 2D"]),
    case("h-fours", True, ["KC KD KH KS 2C", "KC KD KH KS 3C", "QC QD QH QS AC", "3D KS KH KC KD"]),
    case("h-pair-kickers", True, ["8C 8D AH 7S 5C", "8H 8S AC 7D 4C", "8C 8H KS QS JS", "AD 5S 8S 7H 8D", "7C 7D AH KS QC"]),
    case("h-flush-fifth-card", True, ["AC TC 8C 6C 3C", "AD TD 8D 6D 4D", "4S 6S 8S TS AS", "KH QH JH TH 8H"]),
    case("h-high-card-tie", True, mixed(rng, "AC QD 9H 6S 3C", 6) + ["AC QD 9H 6S 2C", "KC QD JH TS 8C"] + mixed(rng, "AC QD 9H 6S 3C", 4)),
    case("h-gap-of-four", True, ["5C 5D 7H 8S 9C", "5H 6D 7S 8C 9D", "9H 9D 7C 6S 5S"]),
    case("h-better-later", True, [h for h in LADDER[:12] for _ in range(3)]),
    case("h-rand-few-ranks", True, rand(rng, 60, "2345A", "CDH")),
    case("h-rand-pairs", True, [h for h in rand(rng, 400) if len({c[0] for c in h}) == 4]),
    case("h-rand", True, rand(rng, 300)),
    case("h-large", True, rand(rng, 1000)),
]
ties = [h for h in rand(rng, 900) if describe(h)[0] >= 7] + mixed(rng, "AC AD KH KS QC", 60)
rng.shuffle(ties)
tests.append(case("h-large-ties", True, ties[:1000]))
(here / "tests.json").write_text(json.dumps(tests, separators=(",", ":")) + "\n")
print(len(tests), "tests")
