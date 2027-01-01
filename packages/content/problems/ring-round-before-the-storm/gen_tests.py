"""Regenerates tests.json deterministically from the Python reference solution, cross-checked
against a simulation that looks at every house in every minute."""
import json, random, importlib.util, pathlib

here = pathlib.Path(__file__).parent
spec = importlib.util.spec_from_file_location("solution", here / "solution.py")
mod = importlib.util.module_from_spec(spec); spec.loader.exec_module(mod)

def simulate(houses, links, starts):
    known, calling, ready = {h for h in starts if h in houses}, {}, {}  # calling: house -> (target, end)
    for minute in range(8 * len(houses) + 4 * len(links) + 20):
        for h, (target, end) in list(calling.items()):
            if end == minute:
                known.add(target); del calling[h]
        for h in known:
            if h in calling or h in ready: continue
            todo = [o for o in houses if {h, o} in links and o not in known]
            if todo: calling[h] = (min(todo), minute + 4)
            else: ready[h] = minute + 15
    assert not calling
    return [[h, m] for m, h in sorted((m, h) for h, m in ready.items())]


def brute(calls):
    houses, links, out = [], [], []
    for name, *a in calls:
        if name == "addHouse":
            out.append("house exists" if a[0] in houses else "ok")
            if a[0] not in houses: houses.append(a[0])
        elif name == "connect":
            if not set(a) <= set(houses): out.append("unknown house")
            elif len(set(a)) == 1: out.append("same house")
            elif set(a) in links: out.append("already connected")
            else: out.append("ok"); links.append(set(a))
        else: out.append(simulate(houses, links, a[0]))
    return out


def case(id, hidden, calls, explanation=None):
    assert len(calls) <= 2 * 10**4 and sum(c[0] == "warn" for c in calls) <= 10
    for name, *a in calls:
        values = a[0] if name == "warn" else a
        assert len(values) <= 1000 and all(0 <= v <= 10**9 for v in values)
    o = mod.StormCalls()
    got = [getattr(o, name)(*([list(a[0])] if name == "warn" else a)) for name, *a in calls]
    if len(calls) <= 200: assert got == brute(calls), id
    t = {"id": id, "hidden": hidden, "ctorArgs": [], "calls": [{"method": c[0], "args": list(c[1:])} for c in calls], "expected": got}
    if explanation: t["explanation"] = explanation
    return t


def net(houses, links, *warnings):
    return [(A, h) for h in houses] + [(C, a, b) for a, b in links] + [(W, s) for s in warnings]


def rand(rng, n, links, warnings, starts, top):
    houses = rng.sample(range(top), n)
    return net(houses, [rng.sample(houses, 2) for _ in range(links)], *[rng.sample(houses, starts) for _ in range(warnings)])


rng = random.Random(253)
A, C, W = "addHouse", "connect", "warn"
tests = [
    case("s1", False, net([2, 3, 5, 7, 8], [(7, 2), (7, 3), (2, 3), (3, 5)], [7]),
         "As in the table: 2 and 7 both call 3 from minute 4 to 8 and are ready at 8 + 15. House 8 is not connected and is never warned."),
    case("s2", False, [(A, 4), (A, 4), (C, 4, 6), (C, 6, 6), (A, 6), (C, 6, 6), (C, 4, 6), (C, 6, 4), (W, [6, 9, 6])],
         "House 6 does not exist at first, so even the connection with itself is an unknown house. Later 6 calls 4 until minute 4, and both are ready at 19. There is no house 9."),
    case("s3", False, net([1, 2, 3, 4], [(1, 2), (1, 3), (1, 4), (3, 4)], [1], [2, 3]),
         "First case: 1 calls 2, then 3 until minute 8. At minute 8 both 1 and 3 call 4, until 12. Second case: 2 and 3 both call 1 until minute 4. Then 3 and 1 both call 4, until 8."),
    case("h-nobody", True, [(W, []), (W, [3]), (A, 3), (W, []), (W, [3])]),
    case("h-all-know", True, net([1, 2, 3], [(1, 2), (2, 3), (1, 3)], [3, 2, 1])),
    case("h-one-in-the-middle", True, net([10, 1, 2, 3, 4, 5, 6], [(10, i) for i in range(1, 7)], [10], [3], [1, 2, 3, 4, 5, 6])),
    case("h-errors", True, [(C, 1, 2), (A, 1), (C, 1, 1), (C, 1, 2), (C, 2, 1), (A, 2), (C, 2, 1), (C, 1, 2), (C, 2, 2), (A, 1), (W, [1]), (A, 3), (C, 3, 2), (W, [1]), (W, [3])]),
    case("h-ring", True, net(range(12), [(i, (i + 1) % 12) for i in range(12)], [0], [0, 6], [0, 5])),
    case("h-everyone-connected", True, net(range(12), [(i, j) for i in range(12) for j in range(i)], [0], [11], [4, 9])),
    case("h-chain", True, net(range(300), [(i, i + 1) for i in range(299)], [0], [299])),
]
for i, a in enumerate([(6, 7, 3, 1, 50), (12, 20, 3, 2, 100), (20, 22, 3, 1, 1000), (25, 60, 4, 3, 10**9), (40, 120, 3, 1, 10**9), (30, 150, 3, 5, 10**9)]):
    tests.append(case(f"h-rand-{i}", True, rand(rng, *a)))
tests.append(case("h-star", True, net(range(400), [(399, i) for i in range(399)], [399], [0])))
tests.append(case("h-large", True, rand(rng, 360, 900, 3, 2, 10**9)))
(here / "tests.json").write_text(json.dumps(tests, separators=(",", ":")) + "\n")
print(len(tests), "tests")
