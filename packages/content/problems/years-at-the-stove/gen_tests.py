"""Regenerates tests.json deterministically from the Python reference solution, cross-checked
against a set of all months worked. The answer is rounded down to years, which hides most
off-by-one mistakes, so most random cases are picked to have 12k or 12k - 1 months."""
import json, random, importlib.util, pathlib

here = pathlib.Path(__file__).parent
spec = importlib.util.spec_from_file_location("solution", here / "solution.py")
mod = importlib.util.module_from_spec(spec); spec.loader.exec_module(mod)

def months(jobs, today):
    read = lambda text: tuple(map(int, text.split("-")))
    worked = set()
    for first, last in jobs:
        start, end = read(first), read(today if last == "now" else last)
        worked |= {(y, m) for y in range(start[0], end[0] + 1) for m in range(1, 13) if start <= (y, m) <= end}
    return len(worked)


def case(id, hidden, jobs, today, explanation=None, left=None):
    got = mod.Solution().fullYears([list(j) for j in jobs], today)
    if len(jobs) <= 200:
        n = months(jobs, today)
        assert got == n // 12 and (left is None or n % 12 == left), (id, n)
    t = {"id": id, "hidden": hidden, "ctorArgs": [], "calls": [{"method": "fullYears", "args": [jobs, today]}], "expected": [got]}
    if explanation: t["explanation"] = explanation
    return t


def show(k): return f"{k // 12:04d}-{k % 12 + 1:02d}"


def rand(rng, n, years, longest, now):
    """n jobs in the given number of years before today; each is open with probability `now`."""
    end = rng.randint(1990 * 12, 2027 * 12) if years < 900 else 9999 * 12 + 11
    jobs = []
    for _ in range(n):
        a = rng.randint(end - years * 12 + 1, end)
        b = min(end, a + rng.randint(0, longest))
        jobs.append([show(a), "now" if rng.random() < now else show(b)])
    return jobs, show(end)


def near(rng, left, *shape):
    for _ in range(500):
        jobs, today = rand(rng, *shape)
        if months(jobs, today) % 12 == left: return jobs, today
    raise AssertionError("no case found")


rng = random.Random(160)
tests = [
    case("s1", False, [["2021-03", "2021-12"], ["2019-11", "2020-02"], ["2021-10", "now"]], "2022-08",
         "4 months from November 2019 and 18 months from March 2021 make 22, as in the table.", left=10),
    case("s2", False, [["2018-01", "2018-06"], ["2020-07", "2020-12"]], "2024-05",
         "6 and 6 months make exactly one year. The time in between does not count.", left=0),
    case("s3", False, [["2023-02", "now"], ["2023-05", "2023-09"]], "2024-12",
         "The second job lies inside the first, which has run for 23 months: one month short of two years.", left=11),
    case("h-none", True, [], "2025-01"),
    case("h-one-month", True, [["2024-12", "2024-12"]], "2024-12"),
    case("h-started-now", True, [["2024-02", "2024-12"], ["2025-01", "now"]], "2025-01", left=0),
    case("h-calendar-year", True, [["2022-01", "2022-12"]], "2023-01", left=0),
    case("h-month-short", True, [["2022-02", "2022-12"]], "2023-01", left=11),
    case("h-inside", True, [["2010-01", "2019-12"], ["2011-03", "2012-04"], ["2013-01", "2013-01"]], "2020-06", left=0),
    case("h-shared-month", True, [["2015-01", "2015-06"], ["2015-06", "2015-11"]], "2016-01", left=11),
    case("h-single-months", True, [[show(2000 * 12 + 5 * i)] * 2 for i in range(24)], "2012-12", left=0),
    case("h-same-start", True, [["2001-04", "2001-05"], ["2001-04", "2003-03"], ["2001-04", "2002-01"]], "2005-01", left=0),
    case("h-whole-range", True, [["1000-01", "now"]], "9999-12", left=0),
]
for i, (left, shape) in enumerate([(0, (4, 6, 20, 0.2)), (11, (8, 15, 24, 0)), (0, (30, 40, 20, 0)), (11, (60, 150, 30, 0)), (0, (200, 400, 24, 0))]):
    tests.append(case(f"h-rand-{i}", True, *near(rng, left, *shape), left=left))
tests.append(case("h-large-short", True, *rand(rng, 2500, 9000, 50, 0)))
tests.append(case("h-large-long", True, *rand(rng, 4000, 9000, 60000, 0.02)))
(here / "tests.json").write_text(json.dumps(tests, separators=(",", ":")) + "\n")
print(len(tests), "tests")
