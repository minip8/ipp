"""Regenerates tests.json deterministically from the Python reference solution, cross-checked
against a replay of the day that keeps sets of flagged names and marks payments as lost one by one."""
import json, random, importlib.util, pathlib

here = pathlib.Path(__file__).parent
spec = importlib.util.spec_from_file_location("solution", here / "solution.py")
mod = importlib.util.module_from_spec(spec); spec.loader.exec_module(mod)

def brute(payments, flags):
    events = [(int(f.split(",")[0]), 0, i, f.split(",")[1:]) for i, f in enumerate(flags)]
    events += [(int(p.split(",")[1]), 1, i, p.split(",")) for i, p in enumerate(payments)]
    bad, accepted, lost, out = [], {}, {}, []
    for _, is_payment, _, data in sorted(events, key=lambda e: e[:3]):
        if is_payment:
            id, _, card, stall, cents = data
            ok = ["card", card] not in bad and ["stall", stall] not in bad
            if ok: accepted[id] = (card, stall, int(cents))
            out.append(id + (",ok" if ok else ",refused"))
        else:
            bad.append(data)
            for id, (card, stall, cents) in accepted.items():
                if data in (["card", card], ["stall", stall]): lost[id] = cents
    return out + [f"lost,{sum(lost.values())}"]


def case(id, hidden, payments, flags, explanation=None):
    got = mod.Solution().dayReport(list(payments), list(flags))
    if len(payments) <= 400: assert got == brute(payments, flags), id
    t = {"id": id, "hidden": hidden, "ctorArgs": [], "calls": [{"method": "dayReport", "args": [payments, flags]}], "expected": [got]}
    if explanation: t["explanation"] = explanation
    return t


def rand(rng, n, k, names, span, cents):
    ids = rng.sample(range(10 * n), n)
    name = lambda: f"n{rng.randrange(names)}"  # cards and stalls share their names
    payments = [f"{i},{rng.randint(0, span)},{name()},{name()},{rng.randint(0, cents)}" for i in ids]
    flags = [f"{rng.randint(0, span)},{rng.choice(['card', 'stall'])},{name()}" for _ in range(k)]
    return payments, flags


rng = random.Random(6)
tests = [
    case("s1", False, ["p1,90,c7,bakery,500", "p2,120,c7,florist,2000", "p3,100,c4,bakery,750", "p4,101,c9,cheese,300"], ["110,stall,bakery", "100,card,c7"],
         "p2 comes after the flag on c7. p1 and p3 were accepted before the bakery was flagged, so 500 + 750 are lost."),
    case("s2", False, ["b,50,c1,fish,10", "a,50,c2,fish,20", "c,49,c2,soap,40"], ["50,card,c1"],
         "b and a have the same time and stay in the given order. b is paid at the very time of the flag on c1 and is refused, so nothing is lost."),
    case("s3", False, ["x,5,rose,fern,100", "y,15,rose,fern,100", "z,25,fern,rose,100"], ["20,card,rose", "10,card,rose", "30,card,rose"],
         "Card rose is flagged from 10 on. Only y is refused; z is paid at the stall rose, which is not the card. x came before the flag and is lost."),
    case("h-empty", True, [], []),
    case("h-no-payments", True, [], ["1,card,a"]),
    case("h-no-flags", True, ["b,9,c,s,1", "a,10,c,s,2", "c,8,c,s,3"], []),
    case("h-numeric-time", True, ["a,1000000000,c1,s1,5", "b,999999999,c2,s1,6", "c,0,c3,s1,7", "d,20,c4,s1,8", "e,3,c5,s1,9"], ["100,stall,s1"]),
    case("h-lost-once", True, ["a,1,c,s,700", "b,2,c,t,30", "d,3,e,s,4"], ["5,card,c", "6,stall,s", "7,card,c"]),
    case("h-refused-not-lost", True, ["a,10,c,s,100"], ["5,card,c", "20,stall,s"]),
    case("h-time-zero", True, ["a,0,c,s,100", "b,0,d,s,0"], ["0,card,c", "1,stall,s"]),
    case("h-ties", True, [f"{i},7,c{i % 3},s,{i}" for i in (9, 3, 11, 2, 30, 1, 20, 4)], ["7,card,c0", "8,card,c1"]),
    case("h-big-total", True, [f"q{i},{i},c{i},s,1000000000" for i in range(50)], ["50,stall,s"]),
]
for i, a in enumerate([(8, 3, 4, 12, 50), (30, 10, 8, 40, 1000), (100, 40, 40, 1200, 10**6), (200, 30, 60, 30, 10**9), (300, 200, 200, 10**9, 10**5)]):
    tests.append(case(f"h-rand-{i}", True, *rand(rng, *a)))
tests.append(case("h-large", True, *rand(rng, 2200, 2200, 2700, 10**9, 10**4)))
(here / "tests.json").write_text(json.dumps(tests, separators=(",", ":")) + "\n")
print(len(tests), "tests")
