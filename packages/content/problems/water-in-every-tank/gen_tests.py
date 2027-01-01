"""Regenerates tests.json deterministically from the Python reference solution, cross-checked
against looking up every tank's level on every date."""
import datetime, json, random, importlib.util, pathlib

here = pathlib.Path(__file__).parent
spec = importlib.util.spec_from_file_location("solution", here / "solution.py")
mod = importlib.util.module_from_spec(spec); spec.loader.exec_module(mod)

YEAR = [datetime.date(2024, 1, 1) + datetime.timedelta(i) for i in range(366)]
DAY = {f"{d.month}/{d.day}": i for i, d in enumerate(YEAR)}  # date as text -> day of the year
TEXT = list(DAY)


def brute(dates, levels):
    out = []
    for day in range(366):
        if not any(TEXT[day] in row for row in dates): continue
        total = 0
        for row, litres in zip(dates, levels):
            past = [x for d, x in zip(row, litres) if DAY[d] <= day]
            total += past[-1] if past else litres[0]
        out.append(total)
    return out


def case(id, hidden, dates, levels, explanation=None):
    assert 1 <= len(dates) == len(levels) and sum(map(len, dates)) <= 10**5, id
    for row, litres in zip(dates, levels):
        days = [DAY[d] for d in row]
        assert 1 <= len(row) == len(litres) and days == sorted(set(days)) and all(0 <= x <= 10**9 for x in litres), id
    got = mod.Solution().dailyTotals([list(r) for r in dates], [list(r) for r in levels])
    if sum(map(len, dates)) <= 1500: assert got == brute(dates, levels), id
    t = {"id": id, "hidden": hidden, "ctorArgs": [], "calls": [{"method": "dailyTotals", "args": [dates, levels]}], "expected": [got]}
    if explanation: t["explanation"] = explanation
    return t


def rand(rng, tanks, most, first, last, top):
    """Each tank gets 1 to `most` readings on days first..last-1 of the year."""
    rows = [sorted(rng.sample(range(first, last), rng.randint(1, most))) for _ in range(tanks)]
    return [[TEXT[d] for d in row] for row in rows], [[rng.randint(0, top) for _ in row] for row in rows]


rng = random.Random(61)
tests = [
    case("s1", False, [["3/2", "11/5"], ["3/10", "4/1"]], [[50, 20], [7, 9]],
         "50 + 7, 50 + 7, 50 + 9 and 20 + 9, as in the table."),
    case("s2", False, [["1/31", "2/1", "10/1"], ["2/1"], ["9/30"]], [[100, 80, 0], [5], [30]],
         "Tanks 1 and 2 hold 5 and 30 litres on every date. Tank 0 holds 100, then 80 on 2/1 and on 9/30, then 0."),
    case("s3", False, [["6/9", "6/10", "6/11"]], [[4, 4, 1]], "With one tank, the totals are its own readings, also when two are the same."),
    case("h-one", True, [["12/31"]], [[0]]),
    case("h-same-day", True, [["7/4"], ["7/4"], ["7/4"]], [[1], [2], [3]]),
    case("h-leap-day", True, [["2/28", "3/1"], ["2/29"]], [[10, 20], [1]]),
    case("h-text-order", True, [["1/2", "1/10", "2/1", "10/1", "12/1"], ["1/9", "1/11", "9/9", "11/30"]], [[1, 2, 4, 8, 16], [100, 200, 400, 800]]),
    case("h-swap", True, [["5/1", "5/2"], ["5/1", "5/2"]], [[10, 30], [30, 10]]),
    case("h-every-day", True, [TEXT, ["6/15"]], [[i * i % 97 for i in range(366)], [1000]]),
    case("h-big-levels", True, [["1/1", "12/31"]] * 800, [[10**9, 10**9 - 1]] * 800),
]
for i, a in enumerate([(3, 4, 50, 75, 20), (10, 5, 260, 300, 50), (30, 12, 0, 366, 1000), (200, 3, 0, 366, 10**9), (8, 150, 0, 366, 10**6)]):
    tests.append(case(f"h-rand-{i}", True, *rand(rng, *a)))
tests.append(case("h-large", True, *rand(rng, 5500, 2, 0, 366, 9999)))
(here / "tests.json").write_text(json.dumps(tests, separators=(",", ":")) + "\n")
print(len(tests), "tests")
