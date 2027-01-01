"""Regenerates tests.json deterministically from the Python reference solution, cross-checked
against a table of who has played whom."""
import json, random, importlib.util, pathlib

here = pathlib.Path(__file__).parent
spec = importlib.util.spec_from_file_location("solution", here / "solution.py")
mod = importlib.util.module_from_spec(spec); spec.loader.exec_module(mod)

class Brute:
    def __init__(self, members, pairs):
        self.n = members
        self.met = [[False] * members for _ in range(members)]
        for a, b in pairs: self.met[a][b] = self.met[b][a] = True

    def play(self, a, b):
        new = a != b and not self.met[a][b]
        if new: self.met[a][b] = self.met[b][a] = True
        return new

    def shared(self, a, b):
        return sum(x and y for x, y in zip(self.met[a], self.met[b]))

    def suggest(self, member, count):
        others = [o for o in range(self.n) if o != member and not self.met[member][o] and self.shared(member, o)]
        return sorted(others, key=lambda o: self.shared(member, o), reverse=True)[:count]  # a stable sort


def case(id, hidden, members, pairs, calls, explanation=None):
    assert all(a != b for a, b in pairs) and len({(min(p), max(p)) for p in pairs}) == len(pairs), id
    club = mod.ChessClub(members, [list(p) for p in pairs])
    got = [getattr(club, m)(*args) for m, *args in calls]
    assert max(map(len, club.opponents)) <= 500 and len(calls) <= 500, id
    if members <= 100:
        model = Brute(members, pairs)
        assert got == [getattr(model, m)(*args) for m, *args in calls], id
    t = {"id": id, "hidden": hidden, "ctorArgs": [members, pairs], "calls": [{"method": m, "args": args} for m, *args in calls], "expected": got}
    if explanation: t["explanation"] = explanation
    return t


def rand_pairs(rng, members, n, pick):
    seen, pairs = set(), []
    for _ in range(n):
        a, b = pick(), pick()
        if a != b and (min(a, b), max(a, b)) not in seen:
            seen.add((min(a, b), max(a, b))); pairs.append([a, b])
    return pairs


def rand_calls(rng, members, n, top):
    calls = []
    for _ in range(n):
        a, b, kind = rng.randrange(members), rng.randrange(members), rng.random()
        if kind < 0.3: calls.append(("play", a, b))
        elif kind < 0.5 and a != b: calls.append(("shared", a, b))
        else: calls.append(("suggest", a, rng.randint(1, top)))
    return calls


rng = random.Random(44)
tests = [
    case("s1", False, 7, [[0, 1], [0, 2], [1, 3], [2, 3], [2, 4], [5, 6]],
         [("shared", 0, 3), ("suggest", 0, 5), ("play", 4, 1), ("play", 1, 4), ("suggest", 0, 1), ("play", 0, 3), ("suggest", 0, 5), ("suggest", 5, 3)],
         "After 4 has played 1, members 3 and 4 both share the opponents 1 and 2 with member 0, and 3 is the smaller number. Once 0 has played 3, only 4 is left."),
    case("s2", False, 4, [[0, 1], [1, 2], [2, 0]], [("suggest", 0, 3), ("shared", 0, 1), ("play", 3, 3), ("play", 3, 2), ("suggest", 3, 3)],
         "Members 0, 1 and 2 have all played each other, so there is nobody new for 0. Member 3 cannot play themselves. After a game with 2, they share that opponent with 0 and with 1."),
    case("s3", False, 6, [[5, 0], [5, 1], [5, 2], [4, 1], [4, 2]], [("suggest", 1, 2), ("suggest", 1, 9), ("suggest", 4, 9), ("suggest", 3, 1)],
         "Member 2 has played both opponents of member 1, and member 0 only one of them. Member 3 has played nobody yet."),
    case("h-alone", True, 1, [], [("play", 0, 0), ("suggest", 0, 1)]),
    case("h-empty", True, 5, [], [("suggest", 2, 5), ("shared", 0, 1), ("play", 0, 1), ("play", 1, 2), ("suggest", 2, 5), ("suggest", 0, 5), ("shared", 2, 0), ("shared", 0, 1)]),
    case("h-star", True, 40, [[39, i] for i in range(39)], [("suggest", 39, 5), ("suggest", 7, 100), ("suggest", 7, 7), ("suggest", 7, 8), ("play", 7, 3), ("suggest", 7, 5), ("shared", 7, 3)]),
    case("h-everybody", True, 20, [[i, j] for i in range(20) for j in range(i)], [("suggest", 4, 10), ("shared", 0, 19), ("play", 3, 9)]),
    case("h-two-sides", True, 24, [[i, j] for i in range(12) for j in range(12, 24)], [("suggest", 5, 20), ("suggest", 20, 4), ("shared", 0, 11), ("shared", 0, 12)]),
]
for i, (members, n, calls, top) in enumerate([(8, 10, 40, 4), (15, 30, 100, 10), (40, 60, 200, 10), (80, 500, 200, 20), (100, 200, 200, 100)]):
    tests.append(case(f"h-rand-{i}", True, members, rand_pairs(rng, members, n, lambda: rng.randrange(members)), rand_calls(rng, members, calls, top)))
# A few members play far more often than the rest.
skew = lambda: int(2000 * rng.random() ** 2.5)
tests.append(case("h-large-uneven", True, 2000, rand_pairs(rng, 2000, 5000, skew), rand_calls(rng, 2000, 200, 5)))
n = 10**5
# Every member asked about has played, but the club is mostly people who have not.
pairs = rand_pairs(rng, n, 3000, lambda: rng.randrange(600) * 166)
tests.append(case("h-large-club", True, n, pairs, [("suggest", rng.randrange(600) * 166, rng.randint(1, 6)) for _ in range(500)]))
(here / "tests.json").write_text(json.dumps(tests, separators=(",", ":")) + "\n")
print(len(tests), "tests")
