"""Regenerates tests.json deterministically from the Python reference solution, cross-checked
against a walk through the calendar, one day at a time."""
import json, random, importlib.util, pathlib
from decimal import Decimal

here = pathlib.Path(__file__).parent
spec = importlib.util.spec_from_file_location("solution", here / "solution.py")
mod = importlib.util.module_from_spec(spec); spec.loader.exec_module(mod)

def brute(artists, sales):
    people = sorted((n, int(f), int(e), int(h)) for n, f, e, h in (a.split() for a in artists))
    waiting = [s.split() for s in sales]
    out, day = [], 0
    while waiting and day < 5000:
        for name, first, every, hold in people:
            if day not in range(first, day + 1, every): continue
            due = [s for s in waiting if s[1] == name and int(s[2]) + hold < day]
            if not due: continue
            waiting = [s for s in waiting if s not in due]
            amount = sum(Decimal(s[3]) for s in due) / 100
            out.append(f"{day} {name} {amount:.2f} " + ",".join(s[0] for s in due))
        day += 1
    assert not waiting
    return out


def case(id, hidden, artists, sales, explanation=None, small=True):
    got = mod.Solution().payList(list(artists), list(sales))
    if small: assert got == brute(artists, sales), id
    t = {"id": id, "hidden": hidden, "ctorArgs": [], "calls": [{"method": "payList", "args": [artists, sales]}], "expected": [got]}
    if explanation: t["explanation"] = explanation
    return t


def rand(rng, people, n, first, every, hold, days, cents):
    names = []
    for i in range(people):
        names.append("".join(rng.choice("abcdefghijklmnopqrstuvwxyz") for _ in range(rng.randint(1, 4))) + "abcdefghij"[i % 10] + "klmnopqrst"[i // 10 % 10] + "uvwxyzabcd"[i // 100 % 10])
    assert len(set(names)) == people
    artists = [f"{name} {rng.randint(0, first)} {rng.randint(1, every)} {rng.randint(0, hold)}" for name in names]
    ids = rng.sample(range(36**2, 36**3), n)
    digits = "0123456789abcdefghijklmnopqrstuvwxyz"
    sales = [f"{digits[i // 1296]}{digits[i // 36 % 36]}{digits[i % 36]} {rng.choice(names)} {rng.randint(0, days)} {rng.randint(1, cents)}" for i in ids]
    return artists, sales


rng = random.Random(14)
for _ in range(300):
    a, s = rand(rng, 3, 8, 12, 6, 5, 20, 300)
    assert mod.Solution().payList(a, s) == brute(a, s), (a, s)

B = 10**9
tests = [
    case("s1", False, ["mira 5 7 0", "otto 2 10 3"],
         ["a1 mira 4 1250", "a2 otto 8 90000", "a3 mira 5 300", "a4 otto 9 1999", "a5 mira 11 5"],
         "Mira's sales are cleared on days 4, 5 and 11, so they are paid on days 5, 12 and 12. Otto's are cleared on days 11 and 12, so they are paid on days 12 and 22."),
    case("s2", False, ["zoe 30 30 0", "ben 9 1 0", "kim 1 1 1"], ["x zoe 0 7", "y ben 2 10", "w zoe 29 100000"],
         "Both of Zoe's sales wait for the first pay day, 30, and make 100007 cents. Ben's first pay day is day 9. Kim sold nothing and gets no line."),
    case("s3", False, ["lea 0 4 4"], ["p2 lea 5 250", "p1 lea 3 250", "p3 lea 4 99"],
         "The sales are cleared on days 9, 7 and 8. Lea is paid on days 0, 4, 8, 12 and so on: day 8 is late enough only for p1, and p2 and p3 are paid on day 12."),
    case("h-one-cent", True, ["a 0 1 0"], ["0 a 0 1"]),
    case("h-hold-over-several", True, ["ivy 3 2 9", "ned 3 2 0"], ["n1 ivy 0 500", "n2 ned 0 500", "n3 ivy 1 50", "n4 ned 3 5", "n5 ivy 2 1095"]),
    case("h-text-order", True, ["bo 1 1 0", "al 1 1 0"], [f"t{i} {'bo' if i % 2 else 'al'} {d} {i + 1}" for i, d in enumerate([99, 8, 9, 100, 10, 1, 8, 0, 99, 98])]),
    case("h-far", True, ["far 0 1 0", "edge 1000000000 1000000000 1000000000", "odd 7 3 1000000000"],
         [f"f1 far {B} 10000000", f"f2 edge {B} 1", "f3 edge 0 99", f"f4 odd {B} 12345", f"f5 far {B - 1} 100", f"f6 odd {B - 1} 1", f"f7 odd {B - 2} 1", f"f8 odd {B - 3} 1"], small=False),
    case("h-big-sum", True, ["gallery 0 1000 0"], [f"g{i} gallery {i % 900} {10**7 - i % 3}" for i in range(500)]),
    case("h-rand-0", True, *rand(rng, 2, 15, 5, 5, 3, 20, 200)),
    case("h-rand-1", True, *rand(rng, 5, 40, 20, 7, 10, 40, 5000)),
    case("h-rand-2", True, *rand(rng, 20, 200, 60, 30, 14, 200, 10**5)),
    case("h-rand-same-days", True, *rand(rng, 30, 200, 0, 1, 1, 6, 1000)),
    case("h-rand-far", True, *rand(rng, 30, 200, B, 50, B, B, 10**7), small=False),
    case("h-large", True, *rand(rng, 300, 2000, 10**6, 30, 10**6, B, 10**7), small=False),
]
(here / "tests.json").write_text(json.dumps(tests, separators=(",", ":")) + "\n")
print(len(tests), "tests")
