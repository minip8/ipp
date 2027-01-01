"""Regenerates tests.json deterministically from the Python reference solution, cross-checked
against a character-by-character version that finds every broken rule and takes the earliest."""
import json, random, importlib.util, pathlib

here = pathlib.Path(__file__).parent
spec = importlib.util.spec_from_file_location("solution", here / "solution.py")
mod = importlib.util.module_from_spec(spec); spec.loader.exec_module(mod)

ALNUM = "abcdefghijklmnopqrstuvwxyz0123456789"


def brute_words(text):
    return "".join(c if c in ALNUM else " " for c in text.lower()).split()


def brute(rows, banned):
    out = []
    for row in rows:
        name, site, tag, about = ("".join(row).split(","))
        for _ in range(len(row)):
            name, site, tag, about = (f[1:] if f[:1] == " " else f for f in (name, site, tag, about))
            name, site, tag, about = (f[:-1] if f[-1:] == " " else f for f in (name, site, tag, about))
        broken = []
        mine = [w for w in brute_words(name) if w not in ("llc", "inc", "ltd")]
        missing = [w for w in mine if w not in brute_words(site + " " + tag + " " + about)]
        if len(missing) > len(mine) - len(missing): broken.append((4, "name"))
        for p in banned:
            for text in (tag, about):
                if any(text[i:i + len(p)].lower() == p.lower() for i in range(len(text) - len(p) + 1)): broken.append((3, "banned"))
        if len(tag) not in range(8, 41): broken.append((2, "length"))
        if "" in (name, site, tag, about): broken.append((1, "blank"))
        out.append(min(broken, default=(9, "ok"))[1])
    return out


def case(id, hidden, rows, banned, explanation=None):
    got = mod.Solution().review(list(rows), list(banned))
    assert got == brute(rows, banned), id
    t = {"id": id, "hidden": hidden, "ctorArgs": [], "calls": [{"method": "review", "args": [rows, banned]}], "expected": [got]}
    if explanation: t["explanation"] = explanation
    return t


VOCAB = ["Oak", "Ivy", "kiln", "WAX", "lane", "Loom", "fern", "7", "knots", "Clay", "felt", "tin", "art", "party", "glass", "moss"]
BANNED = ["free money", "Glass", "tin-", "act now", "% off"]


def field(rng, lo, hi, extra=()):
    sep = [" ", " ", " ", "-", " & ", ". ", "'"]
    parts = [rng.choice(VOCAB + list(extra)) for _ in range(rng.randint(lo, hi))]
    text = parts[0] + "".join(rng.choice(sep) + p for p in parts[1:])
    return " " * rng.choice([0, 0, 1, 3]) + text + " " * rng.choice([0, 0, 2])


def rand(rng, n, blank, bad):
    rows = []
    for _ in range(n):
        extra = ["free money", "ACT NOW", "20% off"] if rng.random() < bad else []
        f = [field(rng, 1, 5, ["LLC", "Inc", "ltd"]), rng.choice(VOCAB).lower() + rng.choice(["-", "", "."]) + rng.choice(VOCAB).lower() + ".example",
             field(rng, 2, 7, extra), field(rng, 1, 9, extra)]
        if rng.random() < blank: f[rng.randrange(4)] = rng.choice(["", " ", "    "])
        rows.append(",".join(f))
    return rows


rng = random.Random(11)
tests = [
    case("s1", False, ["Oak & Ivy Ltd,oak-ivy.example,Hand-carved spoons,Spoons and bowls from one workshop",
                       "Blue Kiln,bluekiln.example,   ,Stoneware fired in small batches",
                       "Wax Lane,waxlane.example,Candles,Get FREE MONEY with each candle from Wax Lane"], ["free money"],
         "Row 1 keeps every rule: both oak and ivy are words of the website. Row 2 has a tagline of spaces only. Row 3 breaks two rules, and the length of its tagline comes first."),
    case("s2", False, ["Tin Robin,tinrobin.example,Toys made of TINplate,Robin makes wind-up toys",
                       "Tin Robin,tinrobin.example,Wind-up metal toys,Robin makes each one"], ["tinp"],
         "TINplate contains the phrase tinp. In the second row one of the two words of the name, robin, is used elsewhere, which is half."),
    case("s3", False, ["North Sea Knits LLC,nsk.example,Jumpers for cold days,Made by the sea",
                       "Art Inc,shop.example,Hats for any party,Felt and straw",
                       "Inc.,shop.example,Hats for any party,Felt and straw"], [],
         "Only sea is found out of north, sea and knits. The word art does not appear: party is a different word. The last name has no words left to look for."),
    case("h-length-edges", True, [f"Fern,fern.example,{t},Plants" for t in ("a" * 7, "a" * 8, "a" * 40, "a" * 41, "   " + "a" * 7 + "  ", "  " + "b" * 40 + "  ", "ab    cd", "ab   cd")], []),
    case("h-blank-each", True, [",a.example,Small pots,Clay", "Clay,,Small pots,Clay", "Clay,a.example,,Clay", "Clay,a.example,Small pots,", ",,,", " , , , ", "Clay,a.example,Small pots,Clay"], ["pots"]),
    case("h-half", True, ["One Two Three,x.example,two and one,z", "One Two Three,x.example,just one of,z", "One One Two,x.example,only one of,z", "Two Two One,x.example,only one of,z",
                          "One Two Three Four,one.example,not much here,FOUR", "One Two Three Four Five,one.example,not much here,FOUR"], []),
    case("h-suffixes", True, ["LLC Inc Ltd,x.example,nothing to see,z", "Moss LLC,x.example,a llc of sorts,z", "Incline Moss,x.example,a inc of sorts,z", "Moss l.l.c.,x.example,plain green,l c",
                              "& !,x.example,plain green,z", "moss INC,MOSS.EXAMPLE,plain green,z"], []),
    case("h-banned-places", True, ["act now,act-now.example,Act later please,Calm", "Act,act.example,Please aCT nOW,Calm", "Act,act.example,Please act later,so ACT NOW", "Act,act.example,Please react nowhere,Calm",
                                   "Act,act.example,Please act  now,Calm", "Act,act.example,Please say act,now"], ["Act Now"]),
    case("h-symbols", True, ["Ann's e-bikes,x.example,bikes and s and ann,z", "A+B=C,x.example,(a)[b]{d},z", "Snake_Case,snake.example,10% off it all,z", "Snake_Case,snake.example,10 % off it all,z", "Q (x) \"y\",q.example,\"x\" \\ y.*?,z"], ["0% off", ".*?z"]),
]
for i, (n, blank, bad) in enumerate([(12, 0.3, 0.3), (40, 0.1, 0.2), (80, 0.05, 0.1), (80, 0, 0.5), (100, 0.02, 0.0)]):
    tests.append(case(f"h-rand-{i}", True, rand(rng, n, blank, bad), BANNED[:i + 1]))
tests.append(case("h-large", True, rand(rng, 1000, 0.03, 0.05), BANNED + [f"offer {i}" for i in range(15)]))
(here / "tests.json").write_text(json.dumps(tests, separators=(",", ":")) + "\n")
from collections import Counter
print(len(tests), "tests", Counter(w for t in tests for w in t["expected"][0]))
