"""Regenerates tests.json deterministically from the Python reference solution, cross-checked
against a second table that keeps only the history of played cards and replays it for every answer."""
import json, random, importlib.util, pathlib

here = pathlib.Path(__file__).parent
spec = importlib.util.spec_from_file_location("solution", here / "solution.py")
mod = importlib.util.module_from_spec(spec); spec.loader.exec_module(mod)

ALL = [r + s for s in "CDHS" for r in "23456789TJQKA"]  # also the order of a hand
VALUE = dict(zip("23456789TJQKA", range(2, 15)))


class Replay:
    def __init__(self, deck):
        self.owner = {c: i % 4 for i, c in enumerate(deck)}
        self.played = []

    def state(self):
        lead, points = 0, [0, 0, 0, 0]
        full = len(self.played) // 4 * 4
        for i in range(0, full, 4):
            four = self.played[i:i + 4]
            strength = [VALUE[c[0]] if c[1] == four[0][1] else 0 for c in four]
            lead = (lead + strength.index(max(strength))) % 4
            text = "".join(c[0] for c in four)
            points[lead] += 5 * text.count("5") + 10 * text.count("T") + 10 * text.count("K")
        rest = self.played[full:]
        return (lead + len(rest)) % 4, rest[0][1] if rest else None, points

    def hand(self, p):
        return [c for c in ALL if self.owner.get(c) == p and c not in self.played]

    def legal(self):
        turn, led, _ = self.state()
        mine = self.hand(turn)
        return [c for c in mine if c[1] == led] or mine

    def play(self, p, card):
        if p != self.state()[0] or card not in self.legal(): return -1
        self.played.append(card)
        return self.state()[0]

    def autoPlay(self, turns):
        for _ in range(turns):
            if len(self.played) < len(self.owner): self.played.append(self.legal()[0])
        return self.state()[0]

    def scores(self): return self.state()[2]

    def winner(self):
        points = self.scores()
        return min(range(4), key=lambda p: (-points[p], p))


def case(id, hidden, deck, calls, explanation=None):
    assert len(set(deck)) == len(deck) and len(deck) % 4 == 0 and set(deck) <= set(ALL) and len(calls) <= 1000, id
    a, b = mod.CardTable(list(deck)), Replay(deck)
    got = [getattr(a, m)(*args) for m, *args in calls]
    want = [getattr(b, m)(*args) for m, *args in calls]
    assert got == want, id
    t = {"id": id, "hidden": hidden, "ctorArgs": [deck], "calls": [{"method": m, "args": args} for m, *args in calls], "expected": got}
    if explanation: t["explanation"] = explanation
    return t


def game(rng, size, wrong, auto, looks):
    """A whole game with random legal cards, mixed with attempts that are mostly not allowed."""
    deck = rng.sample(ALL, size)
    table, calls = Replay(deck), []
    for _ in range(size):
        if len(table.played) == size: break
        while rng.random() < wrong:
            p = table.state()[0] if rng.random() < 0.7 else rng.randrange(4)
            hand = table.hand(p)
            c = rng.choice(hand) if hand and rng.random() < 0.8 else rng.choice(ALL)
            calls.append(("play", p, c)); table.play(p, c)
            if len(table.played) == size: break
        if len(table.played) == size: break
        if rng.random() < auto: c = ("autoPlay", rng.randint(1, 6))
        else: c = ("play", table.state()[0], rng.choice(table.legal()))
        calls.append(c); getattr(table, c[0])(*c[1:])
        if rng.random() < looks: calls.append(rng.choice([("scores",), ("winner",), ("hand", rng.randrange(4))]))
    return deck, calls + [("play", table.state()[0], deck[0]), ("autoPlay", 3), ("hand", 0), ("scores",), ("winner",)]


rng = random.Random(51)
for _ in range(400): case("check", True, *game(rng, rng.choice([4, 8, 12, 20, 52]), 0.4, 0.2, 0.5))
full = rng.sample(ALL, 52)
tests = [
    case("s1", False, ["5H", "9H", "AH", "3D", "KC", "TC", "2C", "TH"],
         [("hand", 3), ("play", 0, "5H"), ("play", 1, "TC"), ("play", 1, "9H"), ("play", 2, "AH"), ("play", 3, "TH"), ("scores",),
          ("autoPlay", 4), ("scores",), ("winner",)],
         "Player 1 must follow hearts, so the ten of clubs is refused. Player 2 takes 5 + 10 and leads the 2 of clubs, and player 0 takes a king and a ten with the king."),
    case("s2", False, ["2S", "AD", "KH", "5C"], [("winner",), ("play", 1, "AD"), ("play", 0, "2S"), ("play", 1, "AD"), ("play", 2, "KH"), ("play", 3, "5C"), ("scores",), ("winner",)],
         "Player 1 cannot start. Nobody else holds a spade, so the two of spades wins the trick with a king and a five in it."),
    case("s3", False, ["QD", "3C", "JD", "KD", "AC", "9D", "TS", "4H"], [("play", 0, "TS"), ("hand", 1), ("autoPlay", 3), ("play", 3, "KD"), ("scores",), ("autoPlay", 50), ("scores",)],
         "Player 0 does not hold the ten of spades. In the automatic turns player 0 leads the ace of clubs, player 1 has to follow with the 3 and player 2 holds no club. The king of diamonds is thrown on that trick and goes to player 0."),
    case("h-nothing-scored", True, ["2C", "3C", "4C", "6C"], [("winner",), ("autoPlay", 52), ("scores",), ("winner",), ("autoPlay", 1), ("play", 3, "6C"), ("hand", 3)]),
    case("h-discarded-ace", True, ["7D", "AS", "AH", "8D", "2D", "KS", "KH", "3D"], [("play", 0, "7D"), ("play", 1, "AS"), ("play", 2, "AH"), ("play", 3, "8D"), ("play", 0, "2D"), ("play", 3, "3D"), ("play", 0, "2D"), ("play", 1, "KS"), ("play", 2, "KH"), ("scores",), ("winner",)]),
    case("h-played-card-again", True, ["9C", "8C", "7C", "6C", "5D", "TD", "KD", "AD"], [("play", 0, "9C"), ("play", 0, "5D"), ("play", 1, "8C"), ("play", 1, "8C"), ("autoPlay", 2), ("play", 0, "9C"), ("play", 0, "5D"), ("hand", 0), ("autoPlay", 3), ("winner",)]),
    case("h-equal-points", True, ["3H", "4H", "6H", "KH", "TC", "2D", "AC", "7C"], [("autoPlay", 4), ("scores",), ("autoPlay", 4), ("scores",), ("winner",)]),
    case("h-sorted-hands", True, full, [("hand", p) for p in range(4)]),
    case("h-all-auto", True, full, [("autoPlay", 52), ("scores",), ("winner",)]),
    case("h-auto-by-one", True, ALL[::-1], [c for _ in range(54) for c in (("autoPlay", 1), ("scores",))]),
]
for i, a in enumerate([(8, 0.5, 0, 0.5), (16, 0.3, 0.3, 0.5), (52, 0, 0, 0.3), (52, 0.5, 0, 0.3), (52, 0.3, 0.2, 0.6), (52, 0.75, 0, 1)]):
    tests.append(case(f"h-rand-{i}", True, *game(rng, *a)))
(here / "tests.json").write_text(json.dumps(tests, separators=(",", ":")) + "\n")
print(len(tests), "tests", (here / "tests.json").stat().st_size)
for t in tests[:7]: print(t["id"], t["expected"])
