"""Regenerates tests.json deterministically from the Python reference solution, cross-checked
against a referee that keeps only the list of ships and the list of accepted shots."""
import json, random, importlib.util, pathlib

here = pathlib.Path(__file__).parent
spec = importlib.util.spec_from_file_location("solution", here / "solution.py")
mod = importlib.util.module_from_spec(spec); spec.loader.exec_module(mod)


def brute(size, calls):
    ships, shots, out = ([], []), [], []  # shots[i] was fired by player i % 2
    on = lambda r, c: 0 <= r < size and 0 <= c < size
    def won():
        for p in (0, 1):
            fired = set(shots[p::2])
            if ships[1 - p] and all(s <= fired for s in ships[1 - p]): return p
        return -1
    for m, a in calls:
        if m == "winner": out.append(won())
        elif m == "place":
            p, r, c, n, down = a
            new = {(r + i, c) if down else (r, c + i) for i in range(n)}
            ok = not shots and all(on(*q) for q in new) and not any(new & s for s in ships[p])
            if ok: ships[p].append(new)
            out.append(ok)
        elif won() != -1: out.append("over")
        elif not (ships[0] and ships[1]): out.append("wait")
        elif not on(*a): out.append("off")
        else:
            p, q = len(shots) % 2, tuple(a)
            before = set(shots[p::2])
            shots.append(q)
            k = next((i for i, s in enumerate(ships[1 - p]) if q in s), None)
            out.append("miss" if k is None else "again" if q in before else f"sunk {k}" if ships[1 - p][k] <= before | {q} else f"hit {k}")
    return out


def case(id, hidden, size, calls, explanation=None):
    assert 1 <= size <= 100 and len(calls) <= 10**4, id
    for m, a in calls:
        if m == "place": assert a[0] in (0, 1) and max(abs(a[1]), abs(a[2])) <= 1000 and 1 <= a[3] <= 100 and isinstance(a[4], bool), id
        if m == "fire": assert max(abs(a[0]), abs(a[1])) <= 1000, id
    o = mod.PaperFleets(size)
    got = [getattr(o, m)(*a) for m, a in calls]
    assert got == brute(size, calls), id
    t = {"id": id, "hidden": hidden, "ctorArgs": [size], "calls": [{"method": m, "args": a} for m, a in calls], "expected": got}
    if explanation: t["explanation"] = explanation
    return t


W = ("winner", [])
def P(player, r, c, n, down): return ("place", [player, r, c, n, down])
def F(r, c): return ("fire", [r, c])


def rand(rng, size, tries, longest, shots, aim, stray=0.05):
    """Random drawing, then shots that go for a ship square with probability aim."""
    calls, squares = [], ([], [])
    o = mod.PaperFleets(size)
    for i in range(tries):
        a = [rng.randrange(2), rng.randint(-1, size), rng.randint(-1, size), rng.randint(1, longest), rng.random() < 0.5]
        calls.append(("place", a))
        if o.place(*a): squares[a[0]].extend((a[1] + j, a[2]) if a[4] else (a[1], a[2] + j) for j in range(a[3]))
        if rng.random() < 0.05: calls.append(F(-1, 0))
    rng.shuffle(squares[0]); rng.shuffle(squares[1])
    turn, at = 0, [0, 0]
    for _ in range(shots):
        x = rng.random()
        if x < stray: calls.append(rng.choice([F(size, 0), F(0, size), F(-1, -1), W, P(rng.randrange(2), 0, 0, 1, True)])); continue
        mine = squares[1 - turn]
        if x < stray + aim and at[turn] < len(mine):
            q = mine[at[turn]]; at[turn] += 1
        elif mine and x > 0.9: q = rng.choice(mine)
        else: q = (rng.randrange(size), rng.randrange(size))
        calls.append(F(*q)); turn = 1 - turn
    return size, calls + [W]


rng = random.Random(419)
tests = [
    case("s1", False, 4, [P(0, 0, 0, 2, False), P(1, 1, 2, 3, True), P(1, 3, 1, 2, False), F(1, 2), F(0, 1), F(1, 2), F(0, 0), W, F(2, 2)],
         "Player 1 hits both squares of player 0's only ship and wins. Player 0 spent one of its two shots on a square that was already hit."),
    case("s2", False, 3, [F(0, 0), P(0, 2, 2, 1, True), F(0, 0), P(1, 0, 1, 3, False), P(1, 0, 0, 3, False), F(3, 0), F(1, 1), F(2, 1), F(1, 1), P(0, 0, 0, 1, True), W],
         "No shot counts until both players have a ship. The ship at (0, 1) would leave the sheet, so it is refused. The shot at (3, 0) is off the sheet and player 0 fires again. Firing twice at empty water is a miss both times, and no ship can be added after the first accepted shot."),
    case("s3", False, 5, [P(0, 4, 0, 5, False), P(1, 0, 0, 1, True), P(1, 0, 1, 2, True), F(0, 0), F(0, 0), W, F(1, 1), F(4, 4), F(0, 0), F(4, 4), F(0, 1), W],
         "Player 0 sinks ship 0 at once, then hits ship 1, wastes a shot on the sunk ship 0 and sinks ship 1. That was player 1's last ship."),
    case("h-one-square", True, 1, [W, P(0, 0, 0, 1, False), P(0, 0, 0, 1, True), P(1, 0, 0, 2, True), F(0, 0), P(1, 0, 0, 1, True), F(0, 0), W, F(0, 0), F(9, 9), P(0, 0, 0, 1, True)]),
    case("h-crossing", True, 7, [P(0, 3, 0, 7, False), P(0, 0, 3, 7, True), P(0, 0, 3, 3, True), P(0, 4, 3, 3, True), P(0, 2, 3, 2, True),
                                P(1, 3, 0, 7, False), F(3, 3), F(2, 3), F(3, 3), F(1, 3), F(0, 0), F(0, 3), F(3, 0), F(0, 3), F(3, 1), F(3, 3), W]),
    case("h-refused-leaves-nothing", True, 5, [P(0, 2, 2, 1, True), P(0, 0, 2, 5, True), P(0, 2, 0, 3, False), P(0, 0, 2, 2, True), P(0, 2, 0, 2, False), P(0, 3, 2, 3, True), P(0, 3, 2, 2, True),
                                P(1, 0, 0, 1, True)] + [c for r in range(5) for q in range(5) for c in (F(4, 4), F(r, q))] + [W]),
    case("h-negative", True, 4, [P(0, -1, 0, 1, True), P(0, 0, -1, 2, False), P(0, -3, 2, 4, True), P(0, 3, 3, 1, True), P(1, 1000, 1000, 100, False), P(1, 3, 3, 1, False),
                                F(-1, -1), F(0, -1), F(-1000, 1000), F(0, 3), F(-1, 3), F(3, 0), F(3, 3), W, F(-1, -1)]),
    case("h-full-sheets", True, 6, [P(p, r, 0, 6, False) for p in (0, 1) for r in range(6)] + [P(0, 0, 0, 1, True)] + [F(r, c) for c in range(6) for r in range(6) for _ in (0, 1)] + [W]),
    case("h-again-never-sinks", True, 3, [P(0, 0, 0, 3, True), P(1, 0, 0, 3, False)] + [F(0, 0)] * 8 + [W, F(0, 1), F(1, 1), F(0, 2), W]),
]
for i, a in enumerate([(4, 8, 3, 40, 0.3), (6, 15, 4, 80, 0.4), (10, 25, 5, 200, 0.4), (10, 40, 6, 300, 0.05), (25, 80, 8, 400, 0.8), (100, 60, 100, 300, 0.5)]):
    tests.append(case(f"h-rand-{i}", True, *rand(rng, *a)))
tests.append(case("h-large", True, *rand(rng, 50, 450, 12, 2600, 0.5, 0.01)))
(here / "tests.json").write_text(json.dumps(tests, separators=(",", ":")) + "\n")
print(len(tests), "tests")
for t in tests: print(t["id"], t["expected"][-1], {k: sum(str(e).startswith(k) for e in t["expected"]) for k in ("hit", "sunk", "again", "off", "True", "False", "over")})
