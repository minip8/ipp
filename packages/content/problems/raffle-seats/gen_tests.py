"""Regenerates tests.json deterministically from the Python reference solution, cross-checked
against a room that writes out the holder of every single ticket."""
import json, random, importlib.util, pathlib

here = pathlib.Path(__file__).parent
spec = importlib.util.spec_from_file_location("solution", here / "solution.py")
mod = importlib.util.module_from_spec(spec); spec.loader.exec_module(mod)


def brute(counts, calls):
    room, new, out = list(enumerate(counts)), len(counts), []
    for method, x in calls:
        if method == "join":
            room.append((new, x)); out.append(new); new += 1
            continue
        if method == "removeSeat": guest = room[x][0]
        else: guest = [g for g, c in room for _ in range(c)][x]
        out.append(guest)
        if method != "winner":
            last = room[-1]
            room = [last if g == guest else (g, c) for g, c in room[:-1]]
    return out


def case(id, hidden, counts, calls, explanation=None, check=True):
    o = mod.Raffle(list(counts))
    got = [getattr(o, m)(x) for m, x in calls]
    if check: assert got == brute(counts, calls), id
    t = {"id": id, "hidden": hidden, "ctorArgs": [counts], "calls": [{"method": m, "args": [x]} for m, x in calls], "expected": got}
    if explanation: t["explanation"] = explanation
    return t


def rand(rng, start, n, most, weights, zero=0.2):
    """weights: how often to join, look, remove the winner, remove a seat."""
    draw = lambda: 0 if rng.random() < zero else rng.randint(1, most)
    counts = [draw() for _ in range(start)]
    room, calls = list(counts), []
    total = sum(room)
    for _ in range(n):
        m = rng.choices(["join", "winner", "removeWinner", "removeSeat"], weights)[0]
        if not room or (total == 0 and m != "removeSeat"): m = "join"
        if m == "join":
            x = draw(); room.append(x); total += x
        elif m == "removeSeat": x = seat = rng.randrange(len(room))
        else:
            # Half of the draws sit on the first or last ticket of somebody, where mistakes show.
            x = rng.randrange(total)
            left, seat = x, 0
            while left >= room[seat]: left -= room[seat]; seat += 1
            if rng.random() < 0.5: x += rng.choice([-left, room[seat] - 1 - left])
        calls.append((m, x))
        if m in ("removeWinner", "removeSeat"):
            total -= room[seat]
            room[seat] = room[-1]; room.pop()
    return counts, calls


rng = random.Random(21)
W, J, R, S = "winner", "join", "removeWinner", "removeSeat"
tests = [
    case("s1", False, [3, 0, 2], [(W, 2), (W, 3), (J, 4), (R, 1), (W, 3), (S, 1), (W, 4)],
         "Guest 1 has no tickets, so ticket 3 is guest 2's. After guest 0 leaves, guest 3 sits in seat 0 and holds tickets 0 to 3. Once guest 1 has left, guest 2 in seat 1 holds tickets 4 and 5."),
    case("s2", False, [1, 1, 1], [(S, 2), (W, 1), (R, 0), (W, 0), (J, 5), (W, 5)],
         "Guest 2 leaves the last seat, so nobody moves. Guest 0 wins and guest 1 takes seat 0. Guest 3 joins in seat 1 with tickets 1 to 5."),
    case("s3", False, [], [(J, 0), (J, 2), (W, 0), (R, 1), (S, 0), (J, 1), (W, 0)],
         "Guest 0 has no tickets and cannot win, but can leave by seat. The next guest gets number 2, because numbers are not used again."),
    case("h-one-guest", True, [5000], [(W, 0), (W, 4999), (R, 2500), (J, 1), (R, 0), (J, 0), (S, 0), (J, 7), (W, 6)]),
    case("h-zeros-around", True, [0, 0, 1, 0, 0, 0, 1, 0, 0], [(W, 0), (W, 1), (J, 0), (R, 1), (W, 0), (R, 0), (S, 7), (S, 0), (J, 3), (W, 0), (W, 2)]),
    case("h-empty-and-refill", True, [2, 3], [(R, 4), (R, 0)] + [(J, i % 3) for i in range(12)] + [(R, 0)] * 8 + [(S, 0)] * 4 + [(J, 2), (W, 1)]),
]
for i, (start, n, most, weights) in enumerate([(5, 30, 3, (3, 3, 2, 2)), (0, 200, 5, (4, 3, 2, 1)), (64, 300, 4, (1, 2, 2, 2)), (31, 400, 30, (3, 2, 2, 1)), (200, 400, 10, (1, 3, 1, 1)), (100, 300, 1, (2, 3, 2, 1))]):
    tests.append(case(f"h-rand-{i}", True, *rand(rng, start, n, most, weights)))
tests.append(case("h-heavy", True, *rand(rng, 400, 300, 5000, (1, 2, 2, 1), 0), check=False))
tests.append(case("h-large", True, *rand(rng, 30000, 1500, 9, (1, 3, 3, 2), 0.1), check=False))
(here / "tests.json").write_text(json.dumps(tests, separators=(",", ":")) + "\n")
print(len(tests), "tests")
