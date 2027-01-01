"""Regenerates tests.json deterministically from the Python reference solution, cross-checked
against a table of every winning hand, built from all choices of four groups and a pair."""
import json, random, importlib.util, pathlib
from itertools import combinations_with_replacement

here = pathlib.Path(__file__).parent
spec = importlib.util.spec_from_file_location("solution", here / "solution.py")
mod = importlib.util.module_from_spec(spec); spec.loader.exec_module(mod)

GROUPS = [(i, i, i) for i in range(1, 10)] + [(i, i + 1, i + 2) for i in range(1, 8)]
WINNING = set()
for groups in combinations_with_replacement(GROUPS, 4):
    for p in range(1, 10):
        tiles = sorted(sum(groups, (p, p)))
        if all(tiles[i] != tiles[i + 4] for i in range(10)): WINNING.add(tuple(tiles))


def brute(hand):
    return [d for d in range(1, 10) if tuple(sorted(hand + [d])) in WINNING]


def solve(hand):
    got = mod.Solution().winningDraws(list(hand))
    assert got == brute(hand), hand
    return got


rng = random.Random(328)
DECK = [n for n in range(1, 10) for _ in range(4)]
for _ in range(3000): solve(rng.sample(DECK, 13))
winning = sorted(WINNING)
for full in rng.sample(winning, 3000):
    hand = list(full); hand.pop(rng.randrange(14)); assert solve(hand)


def case(id, hidden, hand, explanation=None):
    hand = [int(c) for c in hand] if isinstance(hand, str) else hand
    if hidden: rng.shuffle(hand)
    assert len(hand) == 13 and max(map(hand.count, hand)) <= 4, id
    got = solve(hand)
    t = {"id": id, "hidden": hidden, "ctorArgs": [], "calls": [{"method": "winningDraws", "args": [hand]}], "expected": [got]}
    if explanation: t["explanation"] = explanation
    return t


tests = [
    case("s1", False, "6251347125364", "1, 4 and 7 each become the pair, with runs for the other twelve tiles. No other number leaves four complete groups and a pair."),
    case("s2", False, "1118882225577", "Three groups of equal tiles are complete. A 5 makes 5 5 5 and the pair 7 7, and a 7 makes 7 7 7 and the pair 5 5."),
    case("s3", False, "4441111666888", "Only a fifth 1 would complete this hand (1 1 1 and the pair 1 1), and there are only four."),
    case("h-every-number", True, "1112345678999"),
    case("h-no-wrap", True, "1112223335589"),
    case("h-pairs-only", True, "1133557799246"),
    case("h-fours", True, "1111222233334"),
    case("h-equal-or-runs", True, "1112223334445"),
    case("h-four-held", True, "2222345678999"),
    case("h-four-held-twice", True, "3333444455556"),
    case("h-middle-gap", True, "1111345678999"),
    case("h-high-end", True, "7778889996667"),
    case("h-single-wait", True, "1112223334449"),
]
# One random hand for each number of winning draws from 1 to 8.
found = {}
for _ in range(20000):
    full = list(rng.choice(winning)); full.pop(rng.randrange(14))
    found.setdefault(len(solve(full)), full)
    if len(found) >= 8: break
for k in sorted(found): tests.append(case(f"h-draws-{k}", True, found[k]))
tests.append(case("h-rand", True, rng.sample(DECK, 13)))
(here / "tests.json").write_text(json.dumps(tests, separators=(",", ":")) + "\n")
print(len(tests), "tests")
