"""Regenerates tests.json deterministically from the Python reference solution, cross-checked
against Python's own csv module and a walk over the years."""
import csv, json, random, re, importlib.util, pathlib

here = pathlib.Path(__file__).parent
spec = importlib.util.spec_from_file_location("solution", here / "solution.py")
mod = importlib.util.module_from_spec(spec); spec.loader.exec_module(mod)

HEAD = "title,year,genre"


def brute(text, asks):
    rows = [next(csv.reader([line]), []) for line in text.split("\n")[1:]]
    rows = [r for r in rows if len(r) == 3 and r[0] != "" and re.fullmatch("[0-9]{4}", r[1])]
    out = []
    for *genre, first, last in asks:
        good = [r for r in rows if not genre or r[2] == genre[0]]
        years = sorted({int(r[1]) for r in good if first <= int(r[1]) <= last})
        out.append([r[0] for y in years for r in good if int(r[1]) == y])
    return out


def case(id, hidden, lines, asks, explanation=None):
    text = "\n".join([HEAD, *lines])
    calls = [{"method": "betweenInGenre" if len(a) == 3 else "between", "args": a} for a in asks]
    shelf = mod.FilmShelf(text)
    got = [getattr(shelf, c["method"])(*c["args"]) for c in calls]
    if len(lines) * len(asks) <= 10**6: assert got == brute(text, asks), id
    t = {"id": id, "hidden": hidden, "ctorArgs": [text], "calls": calls, "expected": got}
    if explanation: t["explanation"] = explanation
    return t


WORDS = ["Salt", "Paper", "River", "Night", "Clock", "Owl", "Tin", "Harbour", "Snow", "Nine"]
GENRES = ["drama", "comedy", "western", "sci-fi, old", "horror", "Drama"]


def field(s, rng):
    return '"' + s.replace('"', '""') + '"' if "," in s or '"' in s or rng.random() < 0.1 else s


def rand_lines(rng, n, lo, hi, bad):
    lines = []
    for _ in range(n):
        title = rng.choice([" ", ", ", ' "', "-"]).join(rng.sample(WORDS, rng.randint(1, 3)))
        row = [title, str(rng.randint(lo, hi)), rng.choice(GENRES)]
        if rng.random() < bad:
            kind = rng.randrange(6)
            if kind == 0: row[0] = ""
            elif kind == 1: row[1] = rng.choice(["", "199", "19945", " 1994", "19x4", "-199", "+199", "1_94"])
            elif kind == 2: row.append("extra")
            elif kind == 3: row.pop()
            elif kind == 4: row[2] = ""
            else: row = [""]
        lines.append(",".join(field(f, rng) for f in row))
    return lines


def rand_asks(rng, n, lo, hi, width):
    asks = []
    for _ in range(n):
        a = rng.randint(lo - 2, hi); b = a + rng.randint(0, width)
        asks.append([a, b] if rng.random() < 0.5 else [rng.choice(GENRES + ["opera"]), a, b])
    return asks


rng = random.Random(588)
short = lambda i: chr(65 + i % 26) + chr(97 + i // 26 % 26) + chr(97 + i // 676)
large = [f"{short(i)},{rng.randint(1000, 9999)},{rng.choice('abcdefgh')}" for i in range(5500)]
large_asks = []
for _ in range(1500):
    a = rng.randint(0, 9990)
    large_asks.append([a, a + 1] if rng.random() < 0.5 else [rng.choice("abcdefgh"), a, a + 9])

tests = [
    case("s1", False, ["Paper Lighthouse,1994,drama", '"Salt, Sand",1987,western', "No Year Given,,drama", '"The ""Quiet"" Hour",1994,comedy'],
         [[1980, 1999], [1988, 1993], ["drama", 1900, 2000]],
         "The film without a year is skipped. The two films of 1994 stay in the order of the text."),
    case("s2", False, ["Owl,2003,horror", "Nine Clocks,1999,horror", "Owl,1999,Horror", "Attic,2003,horror", "Tin River,2004,drama"],
         [[1999, 2003], ["horror", 1999, 2003], ["horror", 2000, 2002], [2004, 2004]],
         "Both end years are included. Horror and horror are different genres, and Owl of 2003 stays before Attic because it comes first in the text."),
    case("s3", False, ["Snow,1961,", ",1961,drama", "Night Bus,1961", "Harbour,61,drama", "Clock,1961,drama,long", "", '"1961","1961","1961"'],
         [[0, 9999], ["drama", 0, 9999], ["1961", 1961, 1961]],
         "Only the first and the last row are good. An empty genre is allowed; the others have no title, the wrong number of fields or a year without four digits."),
    case("h-empty", True, [], [[0, 9999], ["drama", 0, 9999]]),
    case("h-all-bad", True, ["a,b,c", ",,", "x", "", "Title, 1990,drama", "Title,1990 ,drama"], [[0, 9999], ["drama", 1990, 1990]]),
    case("h-quotes", True, ['"""",1990,a', '"a""b",1990,a', '"""a,b""",1990,"a,b"', '",",1989,""', '"",1990,a', '"a"",""b","1991","a""b"'],
         [[1989, 1991], ["a", 1990, 1990], ["a,b", 1990, 1990], ['a"b', 0, 9999], ['"a"', 0, 9999]]),
    case("h-year-ends", True, ["Last,9999,x", "First,0000,x", "Early,0999,x"], [[0, 0], [9999, 9999], [1, 9998], [0, 9999], ["x", 999, 999]]),
    case("h-spaces", True, [" Owl ,1990, drama", "Owl,1990,drama", " ,1990,drama ", "Trailing,1990,drama", ""], [[1990, 1990], ["drama", 1990, 1990], [" drama", 1990, 1990]]),
    case("h-one-year", True, [f"{w},1977,{g}" for g in ("b", "a") for w in WORDS], [[1977, 1977], ["a", 1977, 1977], ["b", 0, 9999], [1978, 1980], [1970, 1976]]),
]
for i, (n, lo, hi, bad, asks, width) in enumerate([(12, 1990, 1995, 0.3, 15, 3), (40, 1980, 2000, 0.2, 30, 6), (100, 1900, 2020, 0.5, 50, 20), (300, 1900, 2020, 0.1, 60, 10), (200, 1990, 1993, 0.2, 10, 1)]):
    tests.append(case(f"h-rand-{i}", True, rand_lines(rng, n, lo, hi, bad), rand_asks(rng, asks, lo, hi, width)))
tests.append(case("h-large", True, large, large_asks))
(here / "tests.json").write_text(json.dumps(tests, separators=(",", ":")) + "\n")
print(len(tests), "tests")
