"""Regenerates tests.json deterministically from the Python reference solution, cross-checked
against brute force over triples (checking the rule attribute by attribute) on small inputs."""
import json, random, importlib.util, pathlib
from itertools import combinations

here = pathlib.Path(__file__).parent
spec = importlib.util.spec_from_file_location("solution", here / "solution.py")
mod = importlib.util.module_from_spec(spec); spec.loader.exec_module(mod)
ATTRS = [("1", "2", "3"), ("red", "green", "purple"), ("solid", "striped", "empty"), ("diamond", "oval", "squiggle")]


def attrs(card):
    words = set(card.split(" "))
    return tuple(next(v for v in names if v in words) for names in ATTRS)


def brute(cards):
    parsed = [attrs(c) for c in cards]
    return sum(1 for x, y, z in combinations(parsed, 3) if all(len({x[i], y[i], z[i]}) != 2 for i in range(4)))


def case(id, hidden, cards, explanation=None):
    got = mod.Solution().countSets(list(cards))
    if len(cards) <= 120:
        assert got == brute(cards), id
    t = {"id": id, "hidden": hidden, "ctorArgs": [], "calls": [{"method": "countSets", "args": [cards]}], "expected": [got]}
    if explanation: t["explanation"] = explanation
    return t


def card(rng, shuffle=True, kinds=None):
    vals = [rng.choice(names) for names in ATTRS] if kinds is None else kinds
    vals = list(vals)
    if shuffle: rng.shuffle(vals)
    return " ".join(vals)


rng = random.Random(41)
every = [" ".join(v) for v in __import__("itertools").product(*ATTRS)]
tests = [
    case("s1", False, ["1 red solid oval", "2 red striped oval", "3 red empty oval", "3 green empty oval"], "Only the three red ovals match."),
    case("s2", False, ["oval red 2 striped", "1 green solid diamond", "purple squiggle empty 3"], "Every attribute is all different: a match, whatever the word order."),
    case("s3", False, ["1 red solid oval", "1 red solid oval", "1 red solid oval", "2 red solid oval"], "Three copies of a card match (every attribute the same); a pair plus a different card never does."),
    case("h-no-match", True, ["1 red solid oval", "1 red solid diamond", "1 red striped oval", "1 green solid oval"]),
    case("h-whole-deck", True, every),
    case("h-whole-deck-shuffled-words", True, [card(rng, True, c.split(" ")) for c in every]),
]
for i, n in enumerate([5, 12, 40, 120]):
    tests.append(case(f"h-rand-{i}", True, [card(rng) for _ in range(n)]))
tests.append(case("h-large-random", True, [card(rng) for _ in range(9000)]))
tests.append(case("h-large-one-kind", True, ["3 purple empty squiggle"] * 6000))
(here / "tests.json").write_text(json.dumps(tests, separators=(",", ":")) + "\n")
print(len(tests), "tests")
