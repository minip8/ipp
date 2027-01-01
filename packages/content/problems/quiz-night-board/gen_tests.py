"""Regenerates tests.json deterministically from the Python reference solution, cross-checked
against a full sort for every question."""
import json, random, importlib.util, pathlib

here = pathlib.Path(__file__).parent
spec = importlib.util.spec_from_file_location("solution", here / "solution.py")
mod = importlib.util.module_from_spec(spec); spec.loader.exec_module(mod)

def brute(teams, scores, calls):
    board, out = {}, []
    for t, s in zip(teams, scores): board[t] = s
    for name, args in calls:
        if name == "setScore": board[args[0]] = args[1]; out.append(None)
        elif name == "addPoints": board[args[0]] = board.get(args[0], 0) + args[1]; out.append(None)
        else:
            order = sorted(board)
            order.sort(key=board.get, reverse=True)  # a stable sort keeps equal scores alphabetical
            out.append(order[:args[0]])
    return out


def case(id, hidden, teams, scores, calls, explanation=None):
    calls = [(name, list(args)) for name, args in calls]
    good = lambda t: 1 <= len(t) <= 10 and t.isascii() and t.isalpha() and t.islower()
    assert len(teams) == len(scores) == len(set(teams)) <= 10**4 and all(map(good, teams)), id
    assert len(calls) <= 5 * 10**4 and all(abs(s) <= 10**9 for s in scores), id
    for name, a in calls:
        assert 1 <= a[0] <= 10**5 if name == "top" else good(a[0]) and abs(a[1]) <= 10**9, id
    o = mod.QuizBoard(list(teams), list(scores))
    got = [getattr(o, name)(*args) for name, args in calls]
    assert sum(len(g) for g in got if g is not None) <= 10**5, id
    if len(teams) * len(calls) <= 10**6: assert got == brute(teams, scores, calls), id
    t = {"id": id, "hidden": hidden, "ctorArgs": [teams, scores], "calls": [{"method": name, "args": args} for name, args in calls], "expected": got}
    if explanation: t["explanation"] = explanation
    return t


def names(rng, n, length):
    seen = {}
    for _ in range(20 * n):
        if len(seen) < n: seen["".join(rng.choices("abcdefghijklmnopqrstuvwxyz", k=rng.randint(1, length)))] = 1
    assert len(seen) == n
    return list(seen)


def rand(rng, n, later, calls, span, k, asks=0.4):
    """n teams at the start and `later` more that can join."""
    pool = names(rng, n + later, 4)
    out = []
    for _ in range(calls):
        r = rng.random()
        if r < asks: out.append(("top", [rng.randint(1, k)]))
        else: out.append((rng.choice(["setScore", "addPoints"]), [rng.choice(pool), rng.randint(-span, span)]))
    return pool[:n], [rng.randint(-span, span) for _ in range(n)], out


rng = random.Random(23)
B = 10**9
tests = [
    case("s1", False, ["owls", "moths"], [30, 20],
         [("top", [1]), ("addPoints", ["moths", 10]), ("top", [2]), ("addPoints", ["moths", -15]), ("setScore", ["newts", 18]), ("top", [2]), ("top", [9])],
         "The moths draw level at 30 and come first alphabetically, then drop to 15. The newts join with 18, between the two."),
    case("s2", False, [], [], [("top", [3]), ("addPoints", ["crabs", -5]), ("addPoints", ["bees", 0]), ("top", [3])],
         "The board starts empty. The crabs join and stand at -5, the bees at 0."),
    case("s3", False, ["larks", "hares", "toads"], [50, 40, 10], [("top", [1]), ("addPoints", ["larks", -45]), ("top", [1]), ("setScore", ["hares", 0]), ("top", [3])],
         "The larks fall to 5, so the hares lead with 40. After the correction to 0 the order is toads 10, larks 5, hares 0."),
    case("h-back-again", True, ["a", "b"], [5, 4], [("setScore", ["a", 8]), ("setScore", ["a", 5]), ("top", [2]), ("setScore", ["a", 5]), ("addPoints", ["a", 0]), ("top", [2]), ("addPoints", ["a", -3]), ("addPoints", ["a", 3]), ("top", [3]), ("top", [1])]),
    case("h-all-equal", True, ["d", "b", "aa", "c", "a", "ab"], [7] * 6, [("top", [4]), ("top", [6]), ("top", [100000])]),
    case("h-wide-totals", True, ["p", "q"], [B, -B], [("addPoints", [t, s]) for _ in range(5) for t, s in (("p", B), ("q", -B))] + [("setScore", ["r", B]), ("top", [3]), ("setScore", ["p", 0]), ("top", [3])]),
    case("h-leader-keeps-falling", True, list("abcdefghij"), list(range(100, 0, -10)), [c for t in "abcdefghij" for c in (("addPoints", [t, -200]), ("top", [2]))]),
    case("h-one-team", True, ["solo"], [0], [("addPoints", ["solo", -1]), ("top", [1]), ("setScore", ["solo", 3]), ("top", [2])]),
]
for i, a in enumerate([(3, 2, 40, 3, 4), (6, 6, 200, 2, 12), (0, 20, 300, 10, 5), (50, 10, 400, 1000, 8), (30, 5, 300, 1, 40), (200, 50, 400, B, 3)]):
    tests.append(case(f"h-rand-{i}", True, *rand(rng, *a)))
tests.append(case("h-many-teams", True, *rand(rng, 5000, 300, 1100, 99999, 2, 0.75)))
(here / "tests.json").write_text(json.dumps(tests, separators=(",", ":")) + "\n")
print(len(tests), "tests")
