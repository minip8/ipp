"""Regenerates tests.json deterministically from the Python reference solution, cross-checked against a version that
keeps the whole file and looks at it again after every line."""
import json, random, importlib.util, pathlib
from datetime import date, timedelta

here = pathlib.Path(__file__).parent
spec = importlib.util.spec_from_file_location("solution", here / "solution.py")
mod = importlib.util.module_from_spec(spec); spec.loader.exec_module(mod)
END = None


def result(lines, name, day):
    mine = [l.split(",") for l in lines if l.startswith(f"{name},{day},")]
    high = lambda i: str(max((int(l[i]) for l in mine if l[i]), default=""))
    return f"{name},{day},{high(2)},{high(3)}"


def brute(calls):
    lines, out = [], []
    for c in calls:
        if c is END:
            days = list(dict.fromkeys(tuple(l.split(",")[:2]) for l in lines))
            out.append([result(lines, n, d) for n, d in days if d == max(e for m, e in days if m == n)])
            lines = []
            continue
        name, day = c.split(",")[:2]
        before = [l.split(",")[1] for l in lines if l.split(",")[0] == name]
        out.append([result(lines, name, before[-1])] if before and before[-1] < day else [])
        lines.append(c)
    return out


def case(id, hidden, calls, explanation=None):
    assert len(calls) <= 5000
    last = {}
    for c in calls:
        if c is END: last = {}; continue
        name, day, *numbers = c.split(",")
        assert 1 <= len(name) <= 20 and name.replace(" ", "a").isalnum() and date.fromisoformat(day) and last.get(name, "") <= day
        assert len(numbers) == 2 and all(x == "" or (str(int(x)) == x and abs(int(x)) <= 10**9) for x in numbers)
        last[name] = day
    o = mod.DailyHighs()
    got = [o.end() if c is END else o.feed(c) for c in calls]
    if len(calls) <= 600: assert got == brute(calls), id
    t = {"id": id, "hidden": hidden, "ctorArgs": [],
         "calls": [{"method": "end", "args": []} if c is END else {"method": "feed", "args": [c]} for c in calls], "expected": got}
    if explanation: t["explanation"] = explanation
    return t


def rand(rng, n, places, move, fail, ends=0.0, low=-50, high=400):
    """move: the chance that a line starts a new day at its greenhouse."""
    names = [f"House {i}" for i in range(places)]
    day = {m: date(2023, 12, 20) + timedelta(rng.randint(0, 9)) for m in names}
    calls = []
    for _ in range(n):
        if rng.random() < ends: calls.append(END); continue
        m = rng.choice(names)
        if rng.random() < move: day[m] += timedelta(rng.choice([1, 1, 1, 2, 30]))
        calls.append(",".join([m, str(day[m]), *("" if rng.random() < fail else str(rng.randint(low, high)) for _ in range(2))]))
    return calls + [END]


rng = random.Random(427)
tests = [
    case("s1", False, ["Fern Hall,2024-03-09,215,4100", "Orchids,2024-03-09,260,900", "Fern Hall,2024-03-09,231,3900", "Fern Hall,2024-03-11,198,", "Orchids,2024-03-09,255,950", END],
         "The line of March 11 shows that March 9 is over at Fern Hall. It says nothing about Orchids. At the end, the open day at Orchids began first."),
    case("s2", False, ["Cacti,2023-12-31,-15,", "Cacti,2023-12-31,-40,", "Cacti,2024-01-01,,70", END], "The highest temperature of December 31 is -15, and there was no power reading. On January 1 it is the other way round."),
    case("s3", False, ["A,2024-05-01,1,1", "B,2024-05-01,2,2", "A,2024-05-02,3,3", END, "A,2024-05-02,9,9", END], "At the end of the first file, the open days are May 1 at B and May 2 at A, and B's began first. The second file has nothing to do with the first."),
    case("h-empty-file", True, [END, END]),
    case("h-no-readings", True, ["A,2024-05-01,,", "A,2024-05-01,,", "A,2024-05-02,,", END]),
    case("h-zero-and-negative", True, ["A,2024-05-01,-7,0", "A,2024-05-01,-3,-1", "A,2024-05-03,0,", "A,2024-05-04,-1000000000,1000000000", END]),
    case("h-similar-names", True, ["House 1,2024-05-01,1,1", "House 11,2024-05-02,2,2", "House,2024-05-03,3,3", "House 1,2024-05-02,4,4", "House 11,2024-05-03,5,5", "house,2024-05-09,6,6", END]),
    case("h-first-open-changes", True, [f"{n},2024-02-{d},{i},{i}" for i, (n, d) in enumerate([("A", 27), ("B", 27), ("C", 27), ("B", 28), ("A", 28), ("C", 27), ("B", 28), ("A", 29), ("C", 28)])] + [END]),
]
for i, a in enumerate([(60, 3, 0.3, 0.2), (200, 8, 0.1, 0.5), (400, 5, 0.9, 0.1, 0.03), (600, 40, 0.3, 0.1, 0.01), (600, 2, 0.02, 0.3)]):
    tests.append(case(f"h-rand-{i}", True, rand(rng, *a)))
tests.append(case("h-large", True, rand(rng, 1700, 12, 0.4, 0.05, 0.0, -10**9, 10**9)))
tests.append(case("h-large-many", True, rand(rng, 1100, 900, 0.5, 0.05)))
(here / "tests.json").write_text(json.dumps(tests, separators=(",", ":")) + "\n")
print(len(tests), "tests")
