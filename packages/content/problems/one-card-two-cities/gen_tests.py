"""Regenerates tests.json deterministically from the Python reference solution, cross-checked
against a comparison of every pair."""
import json, random, importlib.util, pathlib

here = pathlib.Path(__file__).parent
spec = importlib.util.spec_from_file_location("solution", here / "solution.py")
mod = importlib.util.module_from_spec(spec); spec.loader.exec_module(mod)

def brute(payments, limit, gap):
    rows = [p.split(",") for p in payments]
    return [i for i, a in enumerate(rows) if int(a[2]) > limit or
            any(a[0] == b[0] and a[3] != b[3] and abs(int(a[1]) - int(b[1])) <= gap for b in rows)]


def case(id, hidden, payments, limit, gap, explanation=None):
    got = mod.Solution().suspicious(list(payments), limit, gap)
    if len(payments) <= 1000: assert got == brute(payments, limit, gap), id
    t = {"id": id, "hidden": hidden, "ctorArgs": [], "calls": [{"method": "suspicious", "args": [payments, limit, gap]}], "expected": [got]}
    if explanation: t["explanation"] = explanation
    return t


def rand(rng, n, cards, cities, span, most):
    return [f"c{rng.randrange(cards)},{rng.randint(0, span)},{rng.randint(0, most)},t{rng.randrange(cities)}" for _ in range(n)]


rng = random.Random(18)
# One card that stays in one city for a long time and then pays elsewhere.
home = [f"a,{m},5,y" for m in rng.sample(range(5000), 4700)] + [f"a,{m},5,z" for m in range(7000, 7100)]
rng.shuffle(home)
tests = [
    case("s1", False, ["k7,100,40,lyon", "m2,130,900,nice", "k7,145,25,paris", "k7,210,60,lyon", "m2,500,901,nice"], 900, 60,
         "Payments 0 and 2 use card k7 in two cities 45 minutes apart. Payment 4 is over the limit."),
    case("s2", False, ["b1,50,10,rome", "b1,10,10,oslo", "b1,0,10,oslo"], 100, 50,
         "Rome at 50 is at most 50 minutes after both payments in Oslo, so all three are suspicious."),
    case("s3", False, ["x,9,5,bern", "y,9,5,graz", "x,9,7000,bern", "x,10,5,graz"], 6999, 0,
         "With a gap of 0 only payments in the same minute count. Card x is used in Graz one minute after Bern, and y is another card. Only payment 2 is over the limit."),
    case("h-empty", True, [], 10, 10),
    case("h-same-minute", True, ["a,5,1,u", "a,5,1,v", "a,5,1,u", "b,5,1,u"], 1, 0),
    case("h-equal-lines", True, ["a,5,1,u", "a,5,1,u", "a,70,1,v", "a,5,1,u"], 1, 65),
    case("h-over-limit-still-counts", True, ["a,100,500,u", "a,90,1,v", "a,400,500,u"], 400, 10),
    case("h-number-order", True, ["a,1000,1,u", "a,999,1,v", "a,95,1,u", "a,100,1,v", "a,9,1,u"], 5, 5),
    case("h-zero-limit", True, ["a,0,0,u", "a,1000000,1,v", "b,0,0,v"], 0, 999999),
    case("h-whole-range", True, ["a,0,0,u", "a,1000000,1,v", "b,0,0,v"], 10**6, 10**6),
]
for i, (a, limit, gap) in enumerate([((12, 2, 2, 60, 20), 18, 10), ((60, 3, 3, 1000, 50), 45, 20), ((300, 20, 2, 3000, 1000), 990, 60), ((800, 5, 40, 10**5, 1000), 980, 60)]):
    tests.append(case(f"h-rand-{i}", True, rand(rng, *a), limit, gap))
tests.append(case("h-large-one-card", True, home, 5, 2100))
(here / "tests.json").write_text(json.dumps(tests, separators=(",", ":")) + "\n")
print(len(tests), "tests", [len(t["expected"][0]) for t in tests])
