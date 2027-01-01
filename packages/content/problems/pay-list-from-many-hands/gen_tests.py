"""Regenerates tests.json deterministically from the Python reference solution, cross-checked
against a reading from the last row to the first with strptime and Decimal."""
import json, random, re, importlib.util, pathlib
from datetime import date, datetime, timedelta
from decimal import Decimal

here = pathlib.Path(__file__).parent
spec = importlib.util.spec_from_file_location("solution", here / "solution.py")
mod = importlib.util.module_from_spec(spec); spec.loader.exec_module(mod)

FORMS = [("%Y-%m-%d", ["9999-99-99"])]
FORMS += [(f, ["9/9/9999", "9/99/9999", "99/9/9999", "99/99/9999"]) for f in ("%d/%m/%Y", "%m/%d/%Y")]
FORMS += [("%d %b %Y", ["9 aaa 9999", "99 aaa 9999"])]


def shape(s):
    return re.sub("[A-Za-z]", "a", re.sub("[0-9]", "9", s))


def brute(text, limit):
    lines = text.split("\n")
    sep = "\t" if "\t" in lines[0] else ","
    names = [n.strip().lower() for n in lines[0].split(sep)]
    people = []
    for line in reversed(lines[1:]):
        if line.count(sep) != len(names) - 1: continue
        row = dict(zip(names, (c.strip() for c in line.split(sep))))
        if not (row["id"].isdigit() and len(row["id"]) < 10): continue
        when = None
        for form, shapes in FORMS:
            if when is None and shape(row["start"]) in shapes:
                try: when = datetime.strptime(row["start"], form)
                except ValueError: pass
        if when is None or when.year // 100 not in (19, 20): continue
        pay = row["salary"]
        for mark in ("$", "EUR", "GBP"):
            if pay.startswith(mark): pay = pay[len(mark):].lstrip(); break
        digits = shape(pay).removesuffix(".99")
        if not 1 <= len(digits) <= 9 or set(digits) != {"9"}: continue
        if all(p[0] != int(row["id"]) for p in people): people.append((int(row["id"]), when, Decimal(pay)))
    people.sort()
    top = max((p[2] for p in people), default=0)
    below = [p for p in people if p[2] < top]
    return [len([p for p in people if p[2] > limit]),
            next((p[0] for p in people if all(p[1] <= q[1] for q in people)), -1),
            next((p[0] for p in below if all(p[2] >= q[2] for q in below)), -1)]


def case(id, hidden, lines, limit, explanation=None):
    text = "\n".join(lines)
    assert 1 <= len(text) <= 2 * 10**5 and 0 <= limit <= 10**9
    assert all(c in "\n\t" or " " <= c <= "~" for c in text) and ("\t" in lines[0] or "\t" not in text)
    names = [n.strip(" ").lower() for n in lines[0].split("\t" if "\t" in lines[0] else ",")]
    assert all(names.count(n) == 1 for n in ("id", "start", "salary"))
    got = mod.Solution().payQuestions(text, limit)
    assert got == brute(text, limit), (id, got, brute(text, limit))
    t = {"id": id, "hidden": hidden, "ctorArgs": [], "calls": [{"method": "payQuestions", "args": [text, limit]}], "expected": [got]}
    if explanation: t["explanation"] = explanation
    return t


PEOPLE = ["Ana", "Bo", "Cleo", "Dov", "Edda", "Finn", "Gus", "Hana"]
BAD_DATES = ["", "soon", "2019-4-1", "2019-02-29", "30/02/2020", "31/04/2020", "13/13/2013", "0/5/2011", "1899-12-31",
             "2100-01-01", "1 April 2019", "1  Apr 2019", "1 Abc 2019", "01/04/19", "2019/04/01", "1-4-2019", "29 Feb 1900", "2019-04-01x"]
BAD_PAY = ["", "-5000", "31.5", "31.500", "1e5", "1_000", "USD 4000", "$", "$ EUR 100", "EUR", "1234567890", "40000 $", ".50", "300.", "+70", "gbp 90000"]
BAD_IDS = ["", "-3", "1234567890", "12a", "1.0", "4 4", "+6", "#8"]


def written(rng, d):
    month = d.strftime("%b")
    return rng.choice([d.isoformat(), d.strftime("%d/%m/%Y"), f"{d.day}/{d.month}/{d.year}", d.strftime("%m/%d/%Y"),
                       f"{d.month}/{d.day}/{d.year}", f"{d.day} {rng.choice([month, month.upper(), month.lower()])} {d.year}"])


def rand(rng, n, ids, days, pays, bad, tab):
    columns = ["id", "start", "salary", "name", "note"][:rng.randint(3, 5)]
    rng.shuffle(columns)
    sep = "\t" if tab else ","
    pad = lambda s: rng.choice(["", "", " ", "  "]) + s + rng.choice(["", "", " "])
    lines = [sep.join(pad(rng.choice([c, c.upper(), c.title()])) for c in columns)]
    for _ in range(n):
        row = {"id": str(rng.randint(1, ids)).zfill(rng.choice([1, 1, 4])), "name": rng.choice(PEOPLE),
               "start": written(rng, date(1988, 1, 1) + timedelta(rng.randrange(days))),
               "salary": rng.choice(["", "", "$", "$ ", "EUR ", "GBP", "EUR"]) + str(rng.randint(1, pays) * 500) + rng.choice(["", "", ".00", ".50"]),
               "note": rng.choice(["", "", "-", "part time", "see, file" if tab else "see file"])}
        kind = rng.randrange(5) if rng.random() < bad else None
        if kind == 0: row["id"] = rng.choice(BAD_IDS)
        if kind == 1: row["start"] = rng.choice(BAD_DATES)
        if kind == 2: row["salary"] = rng.choice(BAD_PAY + ["31,500"])
        line = sep.join(pad(row[c]) for c in columns)
        if kind == 3: line = rng.choice(["", "   ", line + sep, line.rsplit(sep, 1)[0]])
        lines.append(line)
    return lines


rng = random.Random(504)
for i in range(1500):
    case("small", True, rand(rng, rng.randint(0, 8), 5, rng.choice([3, 500]), rng.choice([2, 9]), 0.4, i % 2), rng.choice([0, 500, 1000, 3000]))

H = "id,start,salary"
tests = [
    case("s1", False, ["ID, Name, Start, Salary", "7, Ana, 2019-04-01, $31000", "12, Bo, 05/03/2018, 24000.50", "",
                       "7, Ana, 1 Apr 2019, EUR 28500", "15, Cleo, 03/25/2018, 45000", "9, Dov, soon, 90000"], 30000,
         "Three people count: 7 with 28500, 12 with 24000.50 and 15 with 45000. Only 15 earns more than 30000, 12 started first (5 March 2018), and 28500 is the second-highest salary."),
    case("s2", False, ["salary\tid\tstart\trole", "500\t3\t7/6/2001\tlights, sound", "GBP 500.00\t2\t6/17/2001\t", "$ 400\t08\t17 JUN 2001\tdoor", "400\t5\t2001-06-18\tdoor"], 400,
         "Two people earn more than 400. Person 3 started on 7 June 2001, the others on 17 or 18 June. The second-highest salary is 400, earned by 5 and 8."),
    case("s3", False, [H, "4,2010-02-30,900", "5,2010-02-28,1,900", "6,2010-02-28,800"], 800,
         "30 February is not a real date, and the second row has four cells. Person 6 does not earn more than 800, and there is no second salary."),
    case("h-header-only", True, [H], 0),
    case("h-bad-does-not-replace", True, [H, "1,2001-01-01,100", "2,2002-02-02,200", "1,2003-03-03,-5", "2,2000-13-01,50"], 99),
    case("h-record-replaced", True, [H, "1,1990-01-01,900", "2,2002-02-02,200", "3,2001-01-01,300", "01,2015-05-05,100"], 250),
    case("h-leap", True, [H, "1,29/02/1900,100", "2,2/29/2000,200", "3,29 feb 2004,300", "4,2001-02-29,400", "5,29/2/2096,500"], 200),
    case("h-slash", True, [H, "1,12/11/2005,10", "2,11/12/2005,20", "3,11/13/2005,30", "4,13/11/2005,30", "5,31/11/2005,40"], 10),
    case("h-cents", True, [H, "1,2005-01-01,30000.01", "2,2005-01-01,30000", "3,2005-01-02,30000.00", "4,2004-12-31,30000.01"], 30000),
    case("h-big-numbers", True, [H, "999999999,31/12/2099,999999999.99", "0,1900-01-01,0", "000000000,1900-01-02,999999999"], 999_999_998),
    case("h-bad-dates", True, [H] + [f"{i},{d},{i}00" for i, d in enumerate(BAD_DATES)] + ["77,1/2/2003,5"], 0),
    case("h-bad-pay", True, [H] + [f"{i},2003-02-01,{p}" for i, p in enumerate(BAD_PAY)] + ["77,1/2/2003,5"], 0),
    case("h-bad-ids", True, [H] + [f"{d},2003-02-01,900" for d in BAD_IDS] + ["77,1/2/2003,5"], 0),
]
for i, a in enumerate([(40, 15, 400, 30, 0.3, False), (200, 60, 9000, 100, 0.2, True), (400, 500, 12000, 200, 0.2, False)]):
    tests.append(case(f"h-rand-{i}", True, rand(rng, *a), 25000))
tests.append(case("h-large", True, rand(rng, 3200, 5000, 13000, 9000, 0.1, True), 2_000_000))
(here / "tests.json").write_text(json.dumps(tests, separators=(",", ":")) + "\n")
print(len(tests), "tests")
