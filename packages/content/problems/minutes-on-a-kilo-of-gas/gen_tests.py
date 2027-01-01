"""Regenerates tests.json deterministically from the Python reference solution, cross-checked
against a pass over all rows for every question."""
import datetime, json, random, re, importlib.util, pathlib
from fractions import Fraction

here = pathlib.Path(__file__).parent
spec = importlib.util.spec_from_file_location("solution", here / "solution.py")
mod = importlib.util.module_from_spec(spec); spec.loader.exec_module(mod)

def brute(rows, asks):
    out = []
    parsed = [(p, b, int(m), int(k), datetime.date.fromisoformat(d)) for p, b, m, k, d in (r.split(",") for r in rows)]
    for pilot, start, end in asks:
        lo, hi = datetime.date.fromisoformat(start), datetime.date.fromisoformat(end)
        mine = [r for r in parsed if r[0] == pilot and lo <= r[4] <= hi]
        out.append([f"{b} {int(Fraction(sum(r[2] for r in mine if r[1] == b), sum(r[3] for r in mine if r[1] == b)) * 100)}"
                    for b in sorted({r[1] for r in mine})])
    return out


def case(id, hidden, rows, asks, explanation=None):
    assert 1 <= len(rows) <= 2 * 10**4 and len(asks) <= 5000
    flown = {}
    for r in rows:
        p, b, m, k, d = r.split(",")
        assert re.fullmatch("[a-z]{1,10}", p) and re.fullmatch("[a-z]{1,10}", b)
        assert all(1 <= int(x) <= 1000 and str(int(x)) == x for x in (m, k))
        assert 2000 <= datetime.date.fromisoformat(d).year <= 2099 and len(d) == 10
        flown.setdefault(p, set()).add(b)
    assert all(len(s) <= 20 for s in flown.values())
    for p, s, e in asks:
        assert re.fullmatch("[a-z]{1,10}", p) and len(s) == len(e) == 10
        assert 2000 <= datetime.date.fromisoformat(s).year and datetime.date.fromisoformat(s) <= datetime.date.fromisoformat(e) and e < "2100"
    o = mod.GasLog(list(rows))
    got = [o.usage(*a) for a in asks]
    if len(rows) * len(asks) <= 10**6: assert got == brute(rows, asks), id
    t = {"id": id, "hidden": hidden, "ctorArgs": [rows], "calls": [{"method": "usage", "args": list(a)} for a in asks], "expected": got}
    if explanation: t["explanation"] = explanation
    return t


def rand(rng, n, q, pilots, balloons, days, most):
    first = datetime.date(2031, 11, 20)
    day = lambda: rng.randrange(days)
    iso = lambda d: (first + datetime.timedelta(d)).isoformat()
    rows = [f"{rng.choice(pilots)},{rng.choice(balloons)},{rng.randint(1, most)},{rng.randint(1, most)},{iso(day())}" for _ in range(n)]
    asks = []
    for _ in range(q):
        a, b = sorted((day(), day()))
        asks.append((rng.choice(pilots), iso(a), iso(b)))
    return rows, asks


rng = random.Random(22)
sample = ["mira,heron,50,25,2031-05-09", "mira,heron,60,20,2031-05-02", "joost,heron,40,10,2031-05-09", "mira,cloud,90,40,2031-05-09"]
many = ["".join(rng.choice("abcdefgh") for _ in range(rng.randint(1, 4))) for _ in range(14)]
tests = [
    case("s1", False, sample, [("mira", "2031-05-01", "2031-05-31"), ("mira", "2031-05-02", "2031-05-08"), ("joost", "2031-05-09", "2031-05-09"), ("mira", "2031-05-03", "2031-05-08")],
         "For the whole month Mira flew heron for 110 minutes on 45 kilos and cloud for 90 minutes on 40. Only the heron row of 2 May lies between 2 and 8 May, and none between 3 and 8 May."),
    case("s2", False, ["ada,pearl,1000,1000,2040-01-01", "ada,pearl,10,1,2040-01-01"], [("ada", "2040-01-01", "2040-01-01"), ("ben", "2040-01-01", "2040-01-01")],
         "1010 minutes on 1001 kilos are a little over 1.00 minutes per kilo. Ben has no rows."),
    case("s3", False, ["kai,moss,7,3,2030-12-31", "kai,moss,1,8,2031-01-01", "lou,moss,500,1,2031-01-01"], [("kai", "2030-12-31", "2031-01-01"), ("kai", "2031-01-01", "2031-12-31"), ("lou", "2030-01-01", "2031-12-31")],
         "Kai: 8 minutes on 11 kilos are 0.727..., so 72. From 1 January on it is 1 minute on 8 kilos, 0.125, so 12. Lou's row does not count for Kai."),
    case("h-exact-hundredths", True, [f"a,b{chr(97 + i)},{m},{k},2020-02-29" for i, (m, k) in enumerate([(29, 100), (57, 100), (58, 100), (1, 1000), (1000, 1), (113, 100), (999, 1000)])],
         [("a", "2020-02-29", "2020-02-29"), ("a", "2020-02-28", "2020-02-28"), ("a", "2020-03-01", "2020-03-01")]),
    case("h-many-on-one-day", True, [f"a,b,{i + 1},{10 - i},2025-06-{d}" for d in ("10", "09", "11") for i in range(5)],
         [("a", f"2025-06-{s}", f"2025-06-{e}") for s, e in [("09", "09"), ("10", "10"), ("09", "10"), ("10", "11"), ("08", "08"), ("12", "30"), ("01", "30")]]),
    case("h-name-order", True, [f"pat,{b},{i + 1},3,2030-01-0{i + 1}" for i, b in enumerate(["sky", "s", "skylark", "aa", "a", "zz", "b"])],
         [("pat", "2030-01-01", "2030-01-07"), ("pat", "2030-01-03", "2030-01-05"), ("pa", "2030-01-01", "2030-01-07"), ("sky", "2030-01-01", "2030-01-07")]),
    case("h-names-run-together", True, ["ab,c,10,1,2030-01-01", "a,bc,20,1,2030-01-01", "abc,a,30,1,2030-01-01"],
         [(p, "2000-01-01", "2099-12-31") for p in ("ab", "a", "abc", "c")]),
]
for i, a in enumerate([(12, 15, ["ann", "bo"], ["x", "y"], 6, 9), (60, 60, ["ann", "bo", "cy"], ["x", "y", "z", "xy"], 40, 30),
                       (200, 100, ["ann", "bo"], many, 90, 1000), (300, 150, list("abcdefghij"), many, 500, 1000), (400, 150, ["a"], ["b"], 30, 1000)]):
    tests.append(case(f"h-rand-{i}", True, *rand(rng, *a)))
tests.append(case("h-large", True, *rand(rng, 2700, 900, ["a", "b"], ["c"], 9000, 1000)))
(here / "tests.json").write_text(json.dumps(tests, separators=(",", ":")) + "\n")
print(len(tests), "tests")
