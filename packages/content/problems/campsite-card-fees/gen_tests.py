"""Regenerates tests.json deterministically from the Python reference solution, cross-checked
against exact fractions with a scored search through all rates."""
import csv, io, json, math, random, importlib.util, pathlib
from fractions import Fraction

here = pathlib.Path(__file__).parent
spec = importlib.util.spec_from_file_location("solution", here / "solution.py")
mod = importlib.util.module_from_spec(spec); spec.loader.exec_module(mod)

PAY, RATE, CUR = "camp,event,amount,currency,country,method", "country,method,points,fixed", "currency,rate"


def brute(payments, rates, currencies, lost):
    pays, rs, cs = (list(csv.DictReader(io.StringIO(t))) for t in (payments, rates, currencies))
    out = []
    for camp in sorted({p["camp"] for p in pays}):
        total = 0
        for p in pays:
            if p["camp"] != camp or p["event"] in ("won", "refund"): continue
            if p["event"] == "lost": total += lost; continue
            fits = [r for r in rs if r["country"] in ("*", p["country"]) and r["method"] in ("*", p["method"])]
            r = max(fits, key=lambda r: 2 * (r["country"] != "*") + (r["method"] != "*"))
            home = Fraction(int(p["amount"])) * Fraction([c["rate"] for c in cs if c["currency"] == p["currency"]][0]) / 10000
            total += math.floor(home * Fraction(int(r["points"]), 10000) + int(r["fixed"]) + Fraction(1, 2))
        out.append(f"{camp},{total}")
    return out


def case(id, hidden, pays, rates, curs, lost, explanation=None):
    args = ["\n".join([PAY] + pays), "\n".join([RATE] + rates), "\n".join([CUR] + curs), lost]
    got = mod.Solution().feesPerCamp(*args)
    if len(pays) <= 400: assert got == brute(*args), id
    t = {"id": id, "hidden": hidden, "ctorArgs": [], "calls": [{"method": "feesPerCamp", "args": args}], "expected": [got]}
    if explanation: t["explanation"] = explanation
    return t


def words(rng, n, size):
    out = set()
    for _ in range(50 * n):
        if len(out) < n: out.add("".join(rng.choice("abcdefghijklmnopqrstuvwxyz") for _ in range(size)))
    return sorted(out)


def rand(rng, n, camps, countries, methods, share, top, stays=3):
    camps, cs, ms, curs = words(rng, camps, 5), words(rng, countries, 2), words(rng, methods, 4), words(rng, 5, 3)
    rates = [f"{c},{m},{rng.randint(0, 1000)},{rng.randint(0, 1000)}" for c in cs + ["*"] for m in ms + ["*"]
             if c == m == "*" or rng.random() < share]
    rng.shuffle(rates)
    pays = [",".join([rng.choice(camps), rng.choice(["stay"] * stays + ["lost", "won", "refund"]), str(rng.randint(0, top)),
                      rng.choice(curs), rng.choice(cs), rng.choice(ms)]) for _ in range(n)]
    return pays, rates, [f"{c},{rng.choice([10000, 5000, rng.randint(1, 10**6), rng.randint(8000, 12000)])}" for c in curs]


rng = random.Random(16)
HOME = ["eur,10000"]
tests = [
    case("s1", False, ["pinewood,stay,12000,eur,fr,card", "pinewood,refund,12000,eur,fr,card", "lakeside,stay,5050,gbp,uk,card",
                       "lakeside,lost,5050,gbp,uk,card", "dunes,won,8000,eur,de,transfer"],
         ["*,*,300,30", "*,card,150,25", "uk,*,250,20"], ["eur,10000", "gbp,11730"], 1500,
         "dunes owes nothing but is listed. lakeside pays 168 for the stay and 1500 for the lost dispute, pinewood 180 + 25."),
    case("s2", False, ["birch,stay,150,eur,at,card", "birch,stay,150,eur,at,card"], ["*,*,100,0"], HOME, 2000,
         "1% of 150 is 1.5 cents. Each stay is rounded up to 2, which makes 4."),
    case("s3", False, ["heron,stay,149,chf,ch,card", "heron,stay,1000,chf,ch,wallet", "heron,stay,1000,chf,it,card"],
         ["*,card,500,7", "*,*,100,1", "ch,card,100,0"], ["chf,10050"], 0,
         "The first is 1% of 149.745, so 1.49745, which gives 1. The second falls through to *,*: 10.05 + 1 gives 11. The third uses *,card: 50.25 + 7 gives 57."),
    case("h-none", True, [], ["*,*,100,10"], HOME, 50),
    case("h-zero-amount", True, ["oak,stay,0,eur,fr,card", "elm,stay,0,eur,fr,cash"], ["*,*,100,10", "fr,cash,1000,0"], HOME, 50),
    case("h-only-free", True, ["oak,won,500,eur,fr,card", "elm,refund,70,eur,fr,card", "elm,won,70,eur,fr,card"], ["*,*,100,10"], HOME, 50),
    case("h-country-first", True, ["oak,stay,10000,eur,fr,card", "oak,stay,10000,eur,de,card", "oak,stay,10000,eur,de,cash"],
         ["*,card,100,0", "*,*,1,0", "fr,*,1000,0"], HOME, 50),
    case("h-exact-first", True, ["oak,stay,10000,eur,fr,card", "elm,stay,10000,eur,fr,cash"],
         ["fr,*,300,2", "*,*,1,0", "*,card,200,1", "fr,card,700,3"], HOME, 50),
    case("h-just-under-half", True, ["oak,stay,4999999,eur,fr,card", "elm,stay,5000000,eur,fr,card"], ["*,*,1,0"], ["eur,10"], 0),
    case("h-half", True, [f"oak,stay,{a},eur,fr,card" for a in range(50, 1000, 100)], ["*,*,100,0"], HOME, 0),
    case("h-biggest", True, ["oak,stay,10000000,eur,fr,card"] * 300, ["*,*,1000,1000"], ["eur,1000000"], 10000),
]
for i, a in enumerate([(12, 3, 2, 2, 0.5, 1000), (60, 6, 3, 3, 0.4, 20000), (200, 15, 6, 4, 0.3, 10**7), (400, 40, 10, 5, 0.6, 999)]):
    tests.append(case(f"h-rand-{i}", True, *rand(rng, *a), rng.randint(0, 10**4)))
tests.append(case("h-large", True, *rand(rng, 4000, 300, 40, 20, 0.8, 10**7, 9), 1500))
(here / "tests.json").write_text(json.dumps(tests, separators=(",", ":")) + "\n")
print(len(tests), "tests")
