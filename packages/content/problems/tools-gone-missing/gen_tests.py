"""Regenerates tests.json deterministically from the Python reference solution, cross-checked
against a direct reading of the definition for every tool."""
import json, random, importlib.util, pathlib

here = pathlib.Path(__file__).parent
spec = importlib.util.spec_from_file_location("solution", here / "solution.py")
mod = importlib.util.module_from_spec(spec); spec.loader.exec_module(mod)

def brute(reports):
    out = []
    for tool in sorted({t for r in reports for t in r[2:]}):
        sightings = [(r[0], r[1]) for r in reports if tool in r[2:]]
        for day, van in sightings:
            if any(d > day for d, _ in sightings): continue
            later = [r[0] for r in reports if r[1] == van and r[0] > day]
            if later: out.append([tool, van, min(later)])
    return out


def case(id, hidden, reports, explanation=None):
    assert len({(r[0], r[1]) for r in reports}) == len(reports), id
    listed = [(r[0], t) for r in reports for t in r[2:]]
    assert len(set(listed)) == len(listed), id
    got = mod.Solution().missingTools([list(r) for r in reports])
    if len(reports) <= 400: assert got == brute(reports), id
    t = {"id": id, "hidden": hidden, "ctorArgs": [], "calls": [{"method": "missingTools", "args": [reports]}], "expected": [got]}
    if explanation: t["explanation"] = explanation
    return t


def rand(rng, days, vans, tools, talks, moves, lost, big=False, arrive=1):
    """Plays the days through. `talks`, `moves` and `lost` are chances per day; a lost tool may come back."""
    top = 10**9 if big else 99
    van_ids = rng.sample(range(1, top), vans)
    tool_ids = rng.sample(range(1, 10**9 if big else 10 * tools), tools)
    place = {t: rng.randrange(vans) for t in tool_ids}
    begin = {t: rng.randrange(arrive) for t in tool_ids}
    day, reports = rng.randint(1, 5), []
    for step in range(days):
        load = {v: [] for v in range(vans)}
        for t in tool_ids:
            if step < begin[t]: continue
            x = rng.random()
            if x < lost: place[t] = None
            elif x < lost + moves: place[t] = rng.randrange(vans)
            if place[t] is not None: load[place[t]].append(t)
        for v in range(vans):
            if rng.random() < talks:
                rng.shuffle(load[v])
                reports.append([day, van_ids[v]] + load[v])
        day += rng.choice([1, 1, 1, 2, 5])
    rng.shuffle(reports)
    return reports or [[1, 1]]


rng = random.Random(400)
tests = [
    case("s1", False, [[1, 7, 101, 102, 103], [1, 8, 104], [2, 8, 104, 102], [4, 7, 101], [5, 7, 101]],
         "Only 103 is missing: van 7 had it on day 1, and its next report, on day 4, is without it. Van 8 has been silent since it last had 102 and 104."),
    case("s2", False, [[3, 1], [1, 1, 50, 60], [2, 2, 60]],
         "Van 1 was empty on day 3, so 50 is missing. 60 turned up in van 2 on day 2, and van 2 has not reported since."),
    case("s3", False, [[1, 5, 9], [2, 5], [3, 5, 9], [6, 5], [8, 5]],
         "Tool 9 was away on day 2 but came back on day 3. After that, the first report without it is on day 6."),
    case("h-one-empty", True, [[1, 1]]),
    case("h-one-day", True, [[1, 1, 5, 6], [1, 2, 7], [1, 3]]),
    case("h-silent-van", True, [[1, 1, 5], [2, 2, 6], [3, 2, 6], [9, 2, 6]]),
    case("h-moved-then-lost", True, [[1, 1, 5], [2, 2, 5], [3, 1], [4, 2], [5, 1]]),
    case("h-moved-same-day-report", True, [[1, 1, 5], [2, 1], [2, 2, 5], [3, 1]]),
    case("h-back-after-long", True, [[10**9, 3, 5], [1, 1, 5], [2, 1], [500, 1]]),
    case("h-newest-first", True, [[9, 1], [7, 1, 2], [5, 1, 2, 1], [3, 1, 2, 1, 10**9]]),
    case("h-same-numbers", True, [[1, 1, 1, 2], [2, 2, 1], [3, 2], [4, 1, 2]]),
]
for i, a in enumerate([(5, 2, 6, 0.7, 0.2, 0.15), (10, 4, 20, 0.5, 0.1, 0.1), (20, 5, 40, 0.9, 0.05, 0.05), (30, 10, 60, 0.3, 0.2, 0.02)]):
    tests.append(case(f"h-rand-{i}", True, rand(rng, *a)))
tests.append(case("h-rand-big-numbers", True, rand(rng, 15, 6, 60, 0.6, 0.1, 0.08, True)))
tests.append(case("h-many-reports", True, rand(rng, 400, 8, 12, 0.8, 0.02, 0.002, arrive=300)))
tests.append(case("h-large", True, rand(rng, 80, 30, 4000, 0.7, 0.03, 0.25, arrive=80)))
(here / "tests.json").write_text(json.dumps(tests, separators=(",", ":")) + "\n")
print(len(tests), "tests")
