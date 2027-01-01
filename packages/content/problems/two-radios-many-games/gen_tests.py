"""Regenerates tests.json deterministically from the Python reference solution, cross-checked
against both full reports, compared game by game after every message."""
import json, random, re, importlib.util, pathlib

here = pathlib.Path(__file__).parent
spec = importlib.util.spec_from_file_location("solution", here / "solution.py")
mod = importlib.util.module_from_spec(spec); spec.loader.exec_module(mod)


def brute(calls):
    heard, out = ([], []), []
    for method, args in calls:
        if method == "hear": heard[args[0]].append(tuple(args[1:]))
        pairs = [[[m for g, m in h if g == game] for h in heard] for game in {g for h in heard for g, _ in h}]
        possible = all(x == y for a, b in pairs for x, y in zip(a, b))
        if method == "hear": out.append(possible)
        elif method == "waiting": out.append(sum(abs(len(a) - len(b)) for a, b in pairs) if possible else 0)
        else: out.append(all(a == b for a, b in pairs))
    return out


def case(id, hidden, calls, explanation=None):
    assert 1 <= len(calls) <= 10**5
    for m, a in calls:
        if m == "hear": assert a[0] in (0, 1) and 0 <= a[1] <= 10**9 and re.fullmatch(r"[A-Za-z0-9+#=-]{1,7}", a[2])
    check = mod.RadioCheck()
    got = [getattr(check, m)(*a) for m, a in calls]
    if len(calls) <= 700: assert got == brute(calls), id
    t = {"id": id, "hidden": hidden, "ctorArgs": [], "calls": [{"method": m, "args": a} for m, a in calls], "expected": got}
    if explanation: t["explanation"] = explanation
    return t


def hear(radio, game, move): return ("hear", [radio, game, move])
W, S = ("waiting", []), ("same", [])


def both(rng, n, games, moves, lead, asks, spoil=None):
    """Two reports of the same n moves. Each station mixes the games in its own way, and station 0 speaks
    with chance `lead`. `spoil` is the place in station 1's report at which a move is changed."""
    played = [(rng.choice(games), rng.choice(moves)) for _ in range(n)]
    reports = []
    for _ in range(2):
        left = {}
        for g, m in reversed(played): left.setdefault(g, []).append(m)
        order = [g for g, _ in played]; rng.shuffle(order)
        reports.append([(g, left[g].pop()) for g in order])
    if spoil is not None:
        g, m = reports[1][spoil]
        reports[1][spoil] = (g, next(x for x in moves if x != m))
    calls, at = [], [0, 0]
    for _ in range(2 * n):
        r = int(rng.random() >= lead)
        if at[r] == n: r = 1 - r
        calls.append(hear(r, *reports[r][at[r]])); at[r] += 1
        if rng.random() < asks: calls.append(rng.choice([W, S]))
    return calls + [W, S]


rng = random.Random(13)
MOVES = ["e4", "e5", "Nf3", "Nc6", "Bb5", "a6", "O-O", "Qxf7#", "Rad1+", "exd8=Q+"]
tests = [
    case("s1", False, [hear(0, 1, "e4"), hear(0, 2, "d4"), hear(1, 2, "d4"), W, S, hear(1, 1, "e4"), S, hear(1, 1, "c5"), hear(0, 1, "e5")],
         "The first move of both games matches. The second move of game 1 is c5 on station 1 and e5 on station 0."),
    case("s2", False, [S, hear(1, 9, "Kd2"), hear(1, 9, "Ke2"), hear(0, 9, "Ke2"), W, S, hear(0, 9, "Kd2")],
         "Two silent stations agree. Then both say Kd2 and Ke2, but in a different order, so the first moves differ, and nothing heard later can change that."),
    case("s3", False, [hear(0, 4, "Ra1"), hear(0, 4, "Ra1"), hear(1, 4, "Ra1"), W, S, hear(1, 4, "Ra1"), W, S],
         "Ra1 is said twice by station 0. After station 1 has said it once, one Ra1 still waits."),
    case("h-silent", True, [W, S, W]),
    case("h-one-station", True, [hear(1, i % 3, "e4") for i in range(20)] + [W, S]),
    case("h-take-turns-leading", True, [c for i in range(30) for c in (hear(i % 2, 5, MOVES[i % 10]), hear(1 - i % 2, 5, MOVES[i % 10]), S)]),
    case("h-wrong-game", True, [hear(0, 1, "e4"), hear(1, 10**9, "e4"), W, S, hear(0, 0, "e4"), W, hear(0, 10**9, "e4"), W, hear(1, 1, "e4"), hear(1, 0, "e4"), S]),
    case("h-capitals", True, [hear(0, 1, "b4"), hear(0, 1, "Bb4"), hear(1, 1, "b4"), hear(1, 1, "bb4"), W, S]),
    case("h-after-the-proof", True, [hear(0, 2, "d4"), hear(0, 1, "e4"), hear(1, 1, "e5"), W, S, hear(1, 2, "d4"), hear(1, 3, "a3"), W, S, hear(0, 3, "a3"), S]),
    case("h-second-in-queue", True, [hear(0, 1, "e4"), hear(0, 1, "d4"), hear(0, 1, "c4"), hear(1, 1, "e4"), W, hear(1, 1, "c4"), W]),
]
for i, (n, games, moves, lead, asks, spoil) in enumerate([
        (15, 3, 2, .5, .5, None), (40, 4, 3, .6, .3, 35), (150, 10, 10, .5, .2, None), (250, 3, 2, .8, .1, 249), (250, 100, 10, .3, .2, None)]):
    tests.append(case(f"h-rand-{i}", True, both(rng, n, [rng.randint(0, 10**9) for _ in range(games)], MOVES[:moves], lead, asks, spoil)))
# Station 1 starts only when station 0 is done; the difference is in the very last move.
tests.append(case("h-far-behind", True, both(rng, 1100, [1, 2], ["e4", "d4"], 1, .1, 1099)))
(here / "tests.json").write_text(json.dumps(tests, separators=(",", ":")) + "\n")
print(len(tests), "tests")
