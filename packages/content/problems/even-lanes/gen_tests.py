"""Regenerates tests.json deterministically from the Python reference solution, cross-checked
against plain lists that are searched from end to end."""
import json, random, importlib.util, pathlib

here = pathlib.Path(__file__).parent
spec = importlib.util.spec_from_file_location("solution", here / "solution.py")
mod = importlib.util.module_from_spec(spec); spec.loader.exec_module(mod)

def brute(lanes, calls):
    pool, out = {l: [] for l in sorted(lanes)}, []
    for name, x in calls:
        at = next((l for l in pool if x in pool[l]), -1)
        if name == "swimmersIn": out.append(list(pool[x]))
        elif name == "laneOf": out.append(at)
        elif name == "enter":
            if at == -1: at = min(pool, key=lambda l: (len(pool[l]), l)); pool[at].append(x)
            out.append(at)
        else:
            moved = -1
            if at != -1:
                pool[at].remove(x)
                full = min(pool, key=lambda l: (-len(pool[l]), l))
                if len(pool[full]) - min(map(len, pool.values())) > 1: moved = pool[full].pop(); pool[at].append(moved)
            out.append(moved)
        sizes = [len(p) for p in pool.values()]; assert max(sizes) - min(sizes) <= 1
    return out


def case(id, hidden, lanes, calls, explanation=None, small=True):
    assert 1 <= len(lanes) == len(set(lanes)) <= 10**4 and all(1 <= l <= 10**9 for l in lanes)
    assert 1 <= len(calls) <= 5 * 10**4 and sum(n == "swimmersIn" for n, _ in calls) <= 100
    assert all(x in lanes if n == "swimmersIn" else 1 <= x <= 10**9 for n, x in calls)
    keeper = mod.LaneKeeper(list(lanes))
    got = [getattr(keeper, name)(x) for name, x in calls]
    assert sum(len(g) for g in got if isinstance(g, list)) <= 10**5
    if small: assert got == brute(lanes, calls), id
    t = {"id": id, "hidden": hidden, "ctorArgs": [lanes], "calls": [{"method": name, "args": [x]} for name, x in calls], "expected": got}
    if explanation: t["explanation"] = explanation
    return t


def rand(rng, k, n, p_enter, top=10**9, looks=100, start=0):
    """start swimmers, then n random calls; now and then a swimmer who is already in or not there."""
    lanes = rng.sample(range(1, top + 1), k)
    ids = iter(rng.sample(range(1, max(top, 10 * (n + start)) + 1), n + start))
    inside, gone, calls = [], [7], []
    for i in range(start + n):
        r = rng.random()
        if i < start or r < p_enter or not inside:
            s = next(ids) if i < start or rng.random() < 0.9 else rng.choice(inside + gone)
            calls.append(("enter", s))
            if s not in inside: inside.append(s)
        elif r < 0.9:
            if rng.random() < 0.05: calls.append(("leave", rng.choice([g for g in gone if g not in inside] or [10**9]))); continue
            j = rng.randrange(len(inside)); inside[j], inside[-1] = inside[-1], inside[j]
            gone.append(inside.pop()); calls.append(("leave", gone[-1]))
        elif r < 0.96 or looks == 0: calls.append(("laneOf", rng.choice(inside + gone)))
        else: calls.append(("swimmersIn", rng.choice(lanes))); looks -= 1
    return lanes, calls


rng = random.Random(59)
for _ in range(2000):
    case("fuzz", True, *rand(rng, rng.randint(1, 5), rng.randint(1, 40), rng.choice([0.4, 0.5, 0.7]), 50))

tests = [
    case("s1", False, [4, 2, 7], [("enter", 11), ("enter", 12), ("enter", 13), ("enter", 14), ("enter", 15), ("leave", 11), ("leave", 13), ("laneOf", 15), ("swimmersIn", 4), ("enter", 12)],
         "When 11 leaves, lane 2 still has one swimmer. When 13 leaves, lane 7 is empty while lane 4 has two, so 15, the last to come into lane 4, moves."),
    case("s2", False, [1, 2], [("enter", 5), ("enter", 6), ("enter", 7), ("leave", 6), ("swimmersIn", 2), ("enter", 8), ("enter", 9), ("leave", 7), ("swimmersIn", 1), ("swimmersIn", 2)],
         "When 6 leaves, lane 2 is empty and lane 1 has two, so 7 moves. Then 8 comes into lane 1 and 9 into lane 2. When 7 leaves, the lanes have two and one, so nobody moves."),
    case("s3", False, [9], [("leave", 3), ("enter", 3), ("enter", 3), ("swimmersIn", 9), ("leave", 3), ("leave", 3), ("laneOf", 3)],
         "3 is not in the pool at first, enters once although the call comes twice, and leaves once."),
    case("h-all-leave", True, [3, 1, 2], [("enter", i) for i in range(1, 10)] + [("leave", i) for i in (1, 4, 7, 2, 5, 8, 3, 6, 9)] + [("swimmersIn", i) for i in (1, 2, 3)] + [("enter", 4)]),
    case("h-equal-needs-no-move", True, [10, 20, 30], [("enter", i) for i in range(1, 7)] + [("leave", 5), ("leave", 4), ("leave", 6), ("leave", 2), ("swimmersIn", 10), ("swimmersIn", 20), ("swimmersIn", 30)]),
    case("h-moved-is-last", True, [1, 2], [("enter", i) for i in range(1, 8)] + [("leave", 2), ("swimmersIn", 2), ("enter", 8), ("enter", 9), ("leave", 1), ("leave", 3), ("leave", 5), ("swimmersIn", 1), ("swimmersIn", 2)]),
    case("h-numbers-as-text", True, [100, 20, 3], [("enter", i) for i in (1, 2, 3, 4)] + [("leave", 2), ("leave", 1), ("laneOf", 4), ("laneOf", 3)]),
    case("h-same-numbers", True, [5, 6], [("enter", 6), ("enter", 5), ("enter", 7), ("leave", 5), ("laneOf", 7), ("laneOf", 5), ("laneOf", 6), ("swimmersIn", 6)]),
]
for i, a in enumerate([(3, 40, 0.5, 60), (4, 150, 0.45, 200), (7, 300, 0.5), (1, 120, 0.5), (50, 300, 0.48, 10**9, 100, 120)]):
    tests.append(case(f"h-rand-{i}", True, *rand(rng, *a)))
tests.append(case("h-large", True, *rand(rng, 2500, 800, 0.45, 10**5, 20, 2800)))
(here / "tests.json").write_text(json.dumps(tests, separators=(",", ":")) + "\n")
print(len(tests), "tests")
