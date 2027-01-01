"""Regenerates tests.json deterministically from the Python reference solution, cross-checked
against a list of all shortest routes and, for each of them, a minute-by-minute set of the places
where the fox could be."""
import json, random, importlib.util, pathlib

here = pathlib.Path(__file__).parent
spec = importlib.util.spec_from_file_location("solution", here / "solution.py")
mod = importlib.util.module_from_spec(spec); spec.loader.exec_module(mod)

def routes(n, pairs, start, home):
    """All shortest routes, by growing every simple route one track at a time."""
    level = [[start]]
    for _ in range(n):
        done = [r for r in level if r[-1] == home]
        if done: return done
        level = [r + [g] for r in level for g in range(n) if (r[-1], g) in pairs and g not in r]
    return []


def caught(n, pairs, route, fox):
    could = {fox}
    if route[0] in could: return True
    for here_, there in zip(route, route[1:]):
        if there in could: return True  # the fox walks from there to here, towards the hen
        could |= {g for f in could for g in range(n) if (f, g) in pairs}
        if there in could: return True
    return False


def brute(n, tracks, call):
    pairs = {(a, b) for a, b in tracks} | {(b, a) for a, b in tracks}
    name, *args = call
    found = routes(n, pairs, args[0], args[-1])
    if name == "steps": return len(found[0]) - 1 if found else -1
    if name == "onTheWay": return sorted({g for r in found for g in r})
    return any(not caught(n, pairs, r, args[1]) for r in found)


def case(id, hidden, n, tracks, calls, explanation=None):
    farm = mod.Farm(n, [list(t) for t in tracks])
    got = [getattr(farm, name)(*args) for name, *args in calls]
    if n <= 10: assert got == [brute(n, tracks, c) for c in calls], (id, tracks, calls)
    assert len(calls) <= 20 and len({frozenset(t) for t in tracks}) == len(tracks)
    t = {"id": id, "hidden": hidden, "ctorArgs": [n, tracks], "calls": [{"method": name, "args": args} for name, *args in calls], "expected": got}
    if explanation: t["explanation"] = explanation
    return t


def rand_tracks(rng, n, m):
    seen = {}
    for _ in range(m):
        a, b = rng.sample(range(n), 2)
        seen.setdefault(frozenset((a, b)), [a, b])
    return list(seen.values())


def rand_calls(rng, n, k):
    out = []
    for i in range(k):
        a, b, c = (rng.randrange(n) for _ in range(3))
        out.append([("steps", a, b), ("onTheWay", a, b), ("safe", a, b, c), ("safe", b, c, a)][i % 4])
    return out


def grid(rng, rows, cols):
    """Gates numbered in a shuffled order, so that a route is not already sorted."""
    name = list(range(rows * cols)); rng.shuffle(name)
    at = lambda r, c: name[r * cols + c]
    tracks = [[at(r, c), at(r, c + 1)] for r in range(rows) for c in range(cols - 1)]
    tracks += [[at(r, c), at(r + 1, c)] for r in range(rows - 1) for c in range(cols)]
    rng.shuffle(tracks)
    return tracks, at


rng = random.Random(913)
for i in range(1500):
    n = rng.randint(2, 7)
    case(f"small-{i}", True, n, rand_tracks(rng, n, rng.randint(0, 11)), rand_calls(rng, n, 8))

farm = [[0, 1], [0, 2], [1, 3], [2, 3], [3, 4], [4, 5], [5, 6]]
diamonds = [t for i in range(0, 180, 3) for t in ([i, i + 1], [i, i + 2], [i + 1, i + 3], [i + 2, i + 3])]
field, at = grid(rng, 50, 50)
tests = [
    case("s1", False, 7, farm, [("steps", 0, 4), ("onTheWay", 0, 4), ("onTheWay", 1, 4), ("safe", 0, 6, 3), ("safe", 0, 6, 4)],
         "For home = 3 the fox is at gate 4 at best when the hen gets home. For home = 4 the fox can be at gate 4 at minute 2, and then walks towards her on the track between gates 3 and 4."),
    case("s2", False, 5, [[0, 1], [1, 2], [3, 4]], [("steps", 0, 3), ("onTheWay", 0, 3), ("safe", 0, 1, 3), ("safe", 0, 4, 2), ("steps", 2, 2), ("onTheWay", 2, 2)],
         "There is no route from gate 0 to gate 3, so the hen cannot get home there. In the second call of safe, no track leads from the fox to the hen's part of the farm. A route from a gate to itself has that one gate."),
    case("s3", False, 5, [[0, 1], [1, 2], [2, 3], [3, 4]], [("safe", 0, 4, 2), ("safe", 1, 4, 2), ("safe", 3, 3, 4), ("safe", 2, 3, 2)],
         "In the first call both can be at gate 2 at minute 2. In the second the hen is home at minute 1. In the third both start at the same gate. In the last the hen is home from the start."),
    case("h-one", True, 1, [], [("steps", 0, 0), ("onTheWay", 0, 0), ("safe", 0, 0, 0)]),
    case("h-no-tracks", True, 3, [], [("steps", 0, 1), ("onTheWay", 0, 1), ("safe", 0, 1, 2), ("safe", 2, 1, 2), ("onTheWay", 1, 1)]),
    case("h-fox-between", True, 4, [[0, 1], [1, 2], [2, 3]], [("safe", 0, 1, 3), ("safe", 0, 2, 3), ("safe", 0, 3, 3), ("safe", 1, 0, 3), ("safe", 0, 3, 1)]),
    case("h-two-routes", True, 8, [[0, 1], [1, 2], [2, 3], [0, 4], [4, 5], [5, 3], [6, 1], [7, 6]], [("onTheWay", 0, 3), ("safe", 0, 6, 3), ("safe", 0, 7, 3), ("safe", 0, 5, 3), ("onTheWay", 7, 3)]),
    case("h-longer-way-too", True, 6, [[0, 1], [1, 2], [0, 3], [3, 4], [4, 2], [2, 5]], [("onTheWay", 0, 2), ("onTheWay", 3, 5), ("steps", 3, 1), ("safe", 0, 4, 2), ("safe", 1, 4, 5)]),
]
for i, (n, m) in enumerate([(8, 9), (10, 14), (10, 25), (60, 75), (300, 420)]):
    tests.append(case(f"h-rand-{i}", True, n, rand_tracks(rng, n, m), rand_calls(rng, n, 20)))
tests.append(case("h-diamonds", True, 181, diamonds, [("steps", 0, 180), ("onTheWay", 0, 180), ("safe", 0, 180, 90), ("safe", 3, 180, 90), ("safe", 177, 0, 90), ("onTheWay", 1, 179)]))
tests.append(case("h-large-field", True, 2500, field, [
    ("steps", at(0, 0), at(49, 49)), ("onTheWay", at(0, 0), at(49, 49)), ("onTheWay", at(10, 40), at(30, 5)),
    ("safe", at(0, 0), at(49, 49), at(25, 24)), ("safe", at(0, 0), at(49, 49), at(24, 24)), ("safe", at(0, 0), at(49, 0), at(25, 49)), ("safe", at(0, 0), at(49, 0), at(24, 49))]))
tests.append(case("h-large", True, 5000, rand_tracks(rng, 5000, 6500), rand_calls(rng, 5000, 20)))
tests.append(case("h-large-row", True, 3000, [[i, i + 1] for i in range(2999)], [("steps", 0, 2999), ("onTheWay", 2999, 1500), ("safe", 0, 2999, 1499), ("safe", 0, 2999, 1500), ("safe", 2999, 0, 1500)]))
(here / "tests.json").write_text(json.dumps(tests, separators=(",", ":")) + "\n")
print(len(tests), "tests", [[e for e in t["expected"] if not isinstance(e, list)] for t in tests])
