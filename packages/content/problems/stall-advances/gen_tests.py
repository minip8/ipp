"""Regenerates tests.json deterministically from the Python reference solution, cross-checked
against a version that hands out every pot separately and measures each claim on a line of cents."""
import json, random, importlib.util, pathlib
from fractions import Fraction
from math import floor

here = pathlib.Path(__file__).parent
spec = importlib.util.spec_from_file_location("solution", here / "solution.py")
mod = importlib.util.module_from_spec(spec); spec.loader.exec_module(mod)


def brute(sales, advances):
    out = []
    for pot in sorted({(s.split(",")[2], *s.split(",")[:2]) for s in sales}):
        day, stall, method = pot
        whole = sum(int(s.rsplit(",", 1)[1]) for s in sales if s.startswith(f"{stall},{method},{day},"))
        # Claims lie end to end from 0; what reaches past the end of the pot is not paid.
        at, lines = 0, []
        for a in advances:
            id, rest = a.split(",", 1)
            if not rest.startswith(f"{stall},{method},{day},"): continue
            amount = rest.rsplit(",", 1)[1]
            size = floor(Fraction(int(amount[:-1]), 100) * whole) if "%" in amount else int(amount)
            got = min(at + size, whole) - min(at, whole)
            at += size
            if got: lines.append(f"{day},{stall},{method},{id},{got}")
        out += [f"{day},{stall},{method},{stall},{max(0, whole - at)}"] + lines
    return out


def case(id, hidden, sales, advances, explanation=None):
    got = mod.Solution().payouts(list(sales), list(advances))
    if len(sales) <= 300: assert got == brute(sales, advances), id
    t = {"id": id, "hidden": hidden, "ctorArgs": [], "calls": [{"method": "payouts", "args": [sales, advances]}], "expected": [got]}
    if explanation: t["explanation"] = explanation
    return t


STALLS = ["bread", "cheese", "fish", "flowers", "honey", "olives", "tea", "teapots", "wool"]
METHODS = ["card", "phone", "voucher"]


def rand(rng, n, m, stalls, days, top, claim, stray=0.1):
    pots = [f"{s},{w},2031-{rng.randint(1, 12):02}-{rng.randint(1, 28):02}" for s in STALLS[:stalls] for w in METHODS for _ in range(days)]
    used = rng.sample(pots, max(1, int(len(pots) * (1 - stray))))
    sales = [f"{rng.choice(used)},{rng.randint(1, top)}" for _ in range(n)]
    ids = rng.sample(range(10, 99999), m)
    amount = lambda: f"{rng.randint(1, 60)}%" if rng.random() < 0.5 else str(rng.randint(1, claim))
    return sales, [f"{rng.choice('abcxyz')}{i},{rng.choice(pots)},{amount()}" for i in ids]


rng = random.Random(4)
P = "tea,card,2031-01-09"
tests = [
    case("s1", False, ["cheese,card,2031-05-04,1250", "flowers,phone,2031-05-04,999", "cheese,card,2031-05-04,750", "cheese,card,2031-05-02,300"],
         ["k7,cheese,card,2031-05-04,30%", "k2,cheese,card,2031-05-04,1500", "k5,flowers,phone,2031-05-04,50%"],
         "k7 receives 30% of 2000 and k2 the 1400 that are left. Half of 999 is 499 after rounding down, so the flower stall keeps 500."),
    case("s2", False, ["tea,card,2031-01-09,1000", "tea,phone,2031-01-09,80"], ["a1,tea,card,2031-01-09,50%", "a2,tea,card,2031-01-09,50%", "a3,tea,card,2031-01-09,10"],
         "Both halves are halves of the whole pot of 1000, so nothing is left for a3, which gets no line. The phone payments are another pot."),
    case("s3", False, ["wool,card,2031-03-01,60"], ["b1,wool,card,2031-03-01,1%", "b2,wool,card,2031-03-02,40", "b3,wool,card,2031-03-01,15"],
         "1% of 60 cents rounds down to 0, and nothing is paid out on 2 March, so only b3 receives money."),
    case("h-no-advances", True, ["tea,card,2031-10-01,5", "tea,card,2031-09-30,6", "bread,phone,2031-10-01,7", "bread,card,2031-10-01,8", "tea,card,2030-12-31,9", "tea,card,2031-10-01,1"], []),
    case("h-whole-pot", True, [P + ",700", "tea,card,2031-01-10,300"], [f"z1,{P},100%", f"y2,{P},100%", "x3,tea,card,2031-01-10,300"]),
    case("h-percent-after-fixed", True, [P + ",1001"], [f"m9,{P},400", f"m8,{P},33%", f"m7,{P},33%", f"m6,{P},1%"]),
    case("h-float-trap", True, [f"tea,card,2031-02-{d:02},{c}" for d, c in enumerate([100, 200, 300, 700, 1100, 4100], 1)],
         [f"c{d}{p},tea,card,2031-02-{d:02},{p}%" for d in range(1, 7) for p in (29, 7, 57)]),
    case("h-stall-is-prefix", True, ["tea,card,2031-01-09,10", "teapots,card,2031-01-09,20", "teapots,phone,2031-01-09,30"], ["a1,teapots,card,2031-01-09,5", "a2,tea,card,2031-01-09,1", "a3,tea,phone,2031-01-09,9"]),
    case("h-only-strays", True, [P + ",50"], ["q1,tea,phone,2031-01-09,50", "q2,bread,card,2031-01-09,50%", "q3,tea,card,2032-01-09,1"]),
    case("h-big", True, [P + ",10000000"] * 250, [f"g1,{P},99%", f"g2,{P},1000000000"]),
]
for i, a in enumerate([(8, 6, 2, 1, 100, 80), (30, 25, 3, 1, 50, 200), (80, 60, 4, 2, 1000, 1500), (200, 120, 9, 2, 10**7, 10**7), (150, 150, 2, 1, 9, 60)]):
    tests.append(case(f"h-rand-{i}", True, *rand(rng, *a)))
tests.append(case("h-large", True, *rand(rng, 1700, 1000, 9, 12, 10**5, 10**5)))
(here / "tests.json").write_text(json.dumps(tests, separators=(",", ":")) + "\n")
print(len(tests), "tests")
