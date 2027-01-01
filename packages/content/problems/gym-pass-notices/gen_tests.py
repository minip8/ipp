"""Regenerates tests.json deterministically from the Python reference solution, cross-checked
against a day-by-day run of the rules in the statement."""
import json, random, importlib.util, pathlib

here = pathlib.Path(__file__).parent
spec = importlib.util.spec_from_file_location("solution", here / "solution.py")
mod = importlib.util.module_from_spec(spec); spec.loader.exec_module(mod)


def brute(passes, changes):
    state = {n: [t, int(s), int(s) + int(l)] for n, t, s, l in passes}
    log, day, queue = [], 0, list(changes)
    last = max(e for _, _, e in state.values()) + sum(int(c[3]) for c in changes if c[2] == "extend")
    for day in range(last + 1):
        while queue and int(queue[0][0]) == day:
            _, name, kind, value = queue.pop(0)
            if kind == "tier": state[name][0] = value
            else: state[name][2] += int(value)
            log.append(f"{day} {name} {state[name][0]} {'switched' if kind == 'tier' else 'extended'}")
        for name, (tier, start, end) in state.items():
            if day == start: log.append(f"{day} {name} {tier} started")
            if day == end - 7 and day >= start: log.append(f"{day} {name} {tier} reminder")
            if day == end: log.append(f"{day} {name} {tier} ended")
    return log


def case(id, hidden, passes, changes, explanation=None):
    passes = [[n, t, str(s), str(l)] for n, t, s, l in passes]
    changes = [[str(d), n, k, str(v)] for d, n, k, v in changes]
    span = {n: [int(s), int(s) + int(l)] for n, _, s, l in passes}
    assert len(span) == len(passes), id
    days = [int(c[0]) for c in changes]
    assert days == sorted(days), id
    for d, n, k, v in changes:
        assert span[n][0] < int(d) < span[n][1], (id, d, n)
        if k == "extend": span[n][1] += int(v)
    got = mod.Solution().noticeLog([list(p) for p in passes], [list(c) for c in changes])
    if max(e for _, e in span.values()) <= 3000 and len(passes) <= 300: assert got == brute(passes, changes), id
    t = {"id": id, "hidden": hidden, "ctorArgs": [], "calls": [{"method": "noticeLog", "args": [passes, changes]}], "expected": [got]}
    if explanation: t["explanation"] = explanation
    return t


TIERS = ["basic", "gold", "silver", "student", "family"]


def rand(rng, n, k, top, longest):
    names = set()
    for _ in range(n * 3):
        if len(names) < n: names.add("".join(rng.choice("abcdefghijklmnopqrstuvwxyz") for _ in range(rng.randint(2, 5))))
    names = sorted(names)
    rng.shuffle(names)
    passes = [(m, rng.choice(TIERS), rng.randint(0, top), rng.randint(1, longest)) for m in names]
    end = {m: [s, s + l] for m, _, s, l in passes}
    changes = []
    # Per member in order of day, so that a change may rely on an earlier extension.
    for m in names:
        day = end[m][0] + 1
        for _ in range(rng.randint(0, 2 * k // n)):
            low = max(day, end[m][1] - 9) if rng.random() < 0.5 else day
            if low >= end[m][1]: break
            day = rng.randint(low, end[m][1] - 1)
            if rng.random() < 0.4: changes.append((day, m, "tier", rng.choice(TIERS)))
            else:
                more = rng.randint(1, 10 if rng.random() < 0.6 else longest)
                end[m][1] += more
                changes.append((day, m, "extend", more))
    place = {}
    for c in changes: place.setdefault(c[1], rng.random())
    changes.sort(key=lambda c: (c[0], place[c[1]]))
    return passes, changes


rng = random.Random(8)
for _ in range(1500):
    case("check", True, *rand(rng, rng.randint(1, 5), rng.randint(0, 12), 15, rng.choice([4, 9, 25])))
tests = [
    case("s1", False, [("ana", "basic", 0, 30), ("bo", "gold", 20, 5)], [(10, "ana", "tier", "gold"), (25, "ana", "extend", 10)],
         "As in the example. The pass of bo lasts only 5 days, so there is no reminder for it."),
    case("s2", False, [("kim", "basic", 2, 7), ("abe", "gold", 2, 1)], [],
         "For kim the reminder is due on the start day. Lines of the same day follow the order of passes."),
    case("s3", False, [("lee", "basic", 0, 20)], [(13, "lee", "extend", 1), (14, "lee", "tier", "gold"), (16, "lee", "extend", 2)],
         "On day 13 the pass is extended before the reminder goes out, which moves it to day 14. The second extension makes the pass end on day 23, 7 days after day 16, so another reminder goes out that day."),
    case("h-single-day", True, [("a", "x", 0, 1)], []),
    case("h-too-late-for-second", True, [("a", "x", 0, 20)], [(17, "a", "extend", 3), (20, "a", "extend", 1)]),
    case("h-short-pass-grows", True, [("a", "x", 5, 3), ("b", "y", 5, 6)], [(6, "a", "extend", 4), (6, "b", "extend", 2), (7, "a", "extend", 50)]),
    case("h-many-on-one-day", True, [("a", "x", 0, 9), ("b", "y", 0, 9)],
         [(8, "b", "tier", "z"), (8, "a", "extend", 3), (8, "b", "extend", 7), (8, "a", "extend", 3), (8, "b", "tier", "w"), (8, "a", "tier", "v")]),
    case("h-many-reminders", True, [("a", "x", 0, 10)], [(4 + 7 * i, "a", "extend", 7) for i in range(40)]),
    case("h-number-order", True, [("a", "x", 9, 1), ("b", "x", 98, 2), ("c", "x", 2, 998)], [(100, "c", "tier", "y")]),
    case("h-far-away", True, [("a", "x", 10**9, 10**5), ("b", "y", 0, 10**5)], [(99999, "b", "extend", 10**5), (10**9 + 99993, "a", "tier", "z")]),
]
for i, a in enumerate([(4, 10, 20, 20), (20, 60, 60, 30), (100, 300, 300, 60), (250, 400, 30, 15)]):
    tests.append(case(f"h-rand-{i}", True, *rand(rng, *a)))
tests.append(case("h-large", True, *rand(rng, 450, 450, 10**9, 10**5)))
tests.append(case("h-large-one-member", True, [("solo", "basic", 0, 10**5)],
                  [(50 * i, "solo", *(("extend", 10**5) if i % 2 else ("tier", TIERS[i % 5]))) for i in range(1, 400)]))
(here / "tests.json").write_text(json.dumps(tests, separators=(",", ":")) + "\n")
print(len(tests), "tests")
