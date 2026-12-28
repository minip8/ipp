"""Regenerates tests.json deterministically from the Python reference solution, cross-checked
against a model that moves every hour on its own."""
import itertools, json, random, importlib.util, pathlib

here = pathlib.Path(__file__).parent
spec = importlib.util.spec_from_file_location("solution", here / "solution.py")
mod = importlib.util.module_from_spec(spec); spec.loader.exec_module(mod)

def brute(teams, ops):
    held = [[] for _ in range(teams)]  # one (price, history) per hour; hours with one history are one lot
    log, step, out = [], itertools.count(), []
    ids = set()
    for name, *a in ops:
        if name == "request":
            out.append(a[0] not in ids)
            if a[0] not in ids: log.append((name, *a))
            ids.add(a[0])
        elif name == "giveBack":
            promised = sum(e[2] for e in log if e[0] == name and e[1] == a[0])
            out.append(promised + a[1] <= len(held[a[0]]))
            if out[-1]: log.append((name, *a))
        elif name == "settle":
            pool, report = [], []
            for e in log:
                if e[0] != "giveBack": continue
                s = next(step)
                pool += [(p, h + (s,)) for p, h in held[e[1]][:e[2]]]
                held[e[1]] = held[e[1]][e[2]:]
            for e in log:
                if e[0] != "request": continue
                s = next(step)
                got = [(p, h + (s,)) for p, h in (pool + [(a[0], ())] * e[3])[:e[3]]]
                pool = pool[e[3]:]
                held[e[2]] += got
                report.append([e[1], sum(p for p, _ in got)])
            log = []
            out.append(report)
        elif name == "lots":
            out.append([[len(list(g)), k[0]] for k, g in itertools.groupby(held[a[0]])])
        else:
            prices = [p for p, _ in held[a[0]]]
            out.append(sum(prices) // len(prices) if prices else 0)
    return out


def case(id, hidden, teams, ops, explanation=None, check=True):
    o = mod.RenderHours(teams)
    got = [getattr(o, name)(*a) for name, *a in ops]
    if check: assert got == brute(teams, ops), id
    t = {"id": id, "hidden": hidden, "ctorArgs": [teams], "calls": [{"method": name, "args": a} for name, *a in ops], "expected": got}
    if explanation: t["explanation"] = explanation
    return t


def rand(rng, n, teams, hours, price, ids=10**9, lots=1.0):
    ops, held = [], [0] * teams
    for _ in range(n):
        team, k = rng.randrange(teams), rng.random()
        if k < .3: ops.append(("request", rng.randint(0, ids), team, rng.randint(1, hours)))
        elif k < .6: ops.append(("giveBack", team, rng.randint(1, hours)))
        elif k < .75: ops.append(("settle", rng.randint(1, price)))
        elif k < .75 + .1 * lots: ops.append(("lots", team))
        else: ops.append(("average", team))
    return teams, ops


rng = random.Random(41)
for _ in range(400):
    teams, ops = rand(rng, 30, rng.randint(1, 3), 6, 4, 40)
    o = mod.RenderHours(teams)
    assert [getattr(o, name)(*a) for name, *a in ops] == brute(teams, ops)

big = 10**5
pingpong = [("request", i, 0, 3) for i in range(300)] + [("settle", 9)]
for i in range(8):
    pingpong += [("giveBack", i % 2, 900 - i), ("request", 1000 + i, 1 - i % 2, 900 - i), ("settle", 50 + i), ("average", 1 - i % 2), ("average", i % 2)]
tests = [
    case("s1", False, 2, [("request", 7, 0, 10), ("settle", 5), ("giveBack", 0, 4), ("giveBack", 0, 7), ("request", 8, 1, 6), ("settle", 8), ("lots", 1), ("average", 1), ("lots", 0)],
         "Team 1 gets 4 hours at 5 from team 0 and 2 new ones at 8: 20 + 16 = 36, and 36 / 6 = 6."),
    case("s2", False, 3, [("request", 1, 0, 2), ("settle", 10), ("request", 1, 1, 5), ("request", 2, 0, 3), ("settle", 20), ("lots", 0), ("average", 0),
                          ("giveBack", 0, 4), ("request", 3, 1, 1), ("request", 4, 2, 2), ("settle", 30), ("lots", 1), ("lots", 2), ("lots", 0), ("average", 0)],
         "Id 1 cannot be used again. Of the 4 hours given back, team 1 gets one at 10, team 2 gets one at 10 and one at 20, and the last one at 20 is gone."),
    case("s3", False, 2, [("average", 0), ("request", 5, 0, 4), ("giveBack", 0, 1), ("settle", 7), ("request", 6, 0, 3), ("giveBack", 0, 2), ("settle", 9), ("lots", 0), ("settle", 1)],
         "Hours asked for are not held until settle, so the first return is refused. Later team 0 gives back 2 hours and gets the same 2 back behind its other hours, plus 1 new one at 9. Lots with the same price stay apart. The last settlement has nothing to do."),
    case("h-promised", True, 1, [("request", 1, 0, 10), ("settle", 3), ("giveBack", 0, 6), ("giveBack", 0, 5), ("giveBack", 0, 4), ("giveBack", 0, 1), ("average", 0), ("lots", 0), ("settle", 4), ("average", 0), ("lots", 0), ("giveBack", 0, 1)]),
    case("h-two-returns-one-lot", True, 2, [("request", 1, 0, 10), ("settle", 3), ("giveBack", 0, 2), ("giveBack", 0, 3), ("request", 2, 1, 4), ("request", 3, 1, 4), ("settle", 6), ("lots", 1), ("lots", 0)]),
    case("h-returner-order", True, 3, [("request", 1, 0, 3), ("settle", 5), ("request", 2, 1, 3), ("settle", 6), ("giveBack", 1, 2), ("giveBack", 0, 2), ("giveBack", 1, 1), ("request", 3, 2, 4), ("settle", 99), ("lots", 2), ("average", 2)]),
    case("h-leftovers-gone", True, 2, [("request", 1, 0, 5), ("settle", 2), ("giveBack", 0, 5), ("settle", 8), ("average", 0), ("lots", 0), ("request", 2, 1, 5), ("settle", 9), ("lots", 1)]),
    case("h-id-after-refused", True, 2, [("request", 0, 0, 5), ("request", 0, 1, 5), ("settle", 2), ("request", 0, 1, 1), ("settle", 3), ("lots", 1), ("request", 1, 1, 1), ("settle", 3), ("lots", 1)]),
    case("h-large-numbers", True, 1, [op for i in range(60) for op in [("request", i, 0, big), ("settle", big - i), ("average", 0)]] + [("giveBack", 0, big)] * 2 + [("settle", 1), ("average", 0)], check=False),
    case("h-ping-pong", True, 2, pingpong),
]
for i, a in enumerate([(40, 2, 8, 5, 60), (200, 3, 10, 20, 400), (600, 5, 30, 9), (1000, 12, 50, 100), (1000, 1, 9, 3)]):
    tests.append(case(f"h-rand-{i}", True, *rand(rng, *a)))
tests.append(case("h-large", True, *rand(rng, 3300, 40, big, big, lots=.3), check=False))
(here / "tests.json").write_text(json.dumps(tests, separators=(",", ":")) + "\n")
print(len(tests), "tests")
