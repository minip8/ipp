"""Regenerates tests.json deterministically from the Python reference solution, cross-checked
against an independent clock-driven simulation."""
import json, random, importlib.util, pathlib, heapq

here = pathlib.Path(__file__).parent
spec = importlib.util.spec_from_file_location("solution", here / "solution.py")
mod = importlib.util.module_from_spec(spec); spec.loader.exec_module(mod)


def simulate(arrivals, durations, capacity):
    """Event simulation: finishes are processed before arrivals at the same time."""
    out = [None] * len(arrivals)
    waiting = []          # indices, FIFO
    busy_until = None     # finish time of the request in service
    events = [(t, 1, i) for i, t in enumerate(arrivals)]  # kind 0 = finish, 1 = arrival
    heapq.heapify(events)
    while events:
        t, kind, i = heapq.heappop(events)
        if kind == 0:
            busy_until = None
            if waiting:
                j = waiting.pop(0)
                busy_until = t + durations[j]; out[j] = busy_until
                heapq.heappush(events, (busy_until, 0, j))
        elif busy_until is None:
            busy_until = t + durations[i]; out[i] = busy_until
            heapq.heappush(events, (busy_until, 0, i))
        elif len(waiting) < capacity:
            waiting.append(i)
        else:
            out[i] = -1
    return out


def case(id, hidden, arrivals, durations, capacity, explanation=None):
    got = mod.Solution().completionTimes(list(arrivals), list(durations), capacity)
    if len(arrivals) <= 5000:
        assert got == simulate(arrivals, durations, capacity), id
    t = {"id": id, "hidden": hidden, "ctorArgs": [],
         "calls": [{"method": "completionTimes", "args": [arrivals, durations, capacity]}], "expected": [got]}
    if explanation: t["explanation"] = explanation
    return t


def rand(rng, n, gap, dur, cap):
    t, arr = 0, []
    for _ in range(n):
        t += rng.randint(0, gap); arr.append(t)
    return arr, [rng.randint(1, dur) for _ in range(n)], cap


rng = random.Random(5)
tests = [
    case("s1", False, [0, 1, 2, 6, 10], [5, 2, 2, 1, 1], 1, "Request 2 finds the one place taken; request 3 arrives after request 1 has started."),
    case("s2", False, [0, 0, 0, 0], [3, 3, 3, 3], 2, "Same arrival time: they arrive in list order; the fourth finds two waiting."),
    case("s3", False, [1, 4, 4], [3, 1, 1], 0, "Request 0 finishes at 4 before the arrivals at 4 are considered; with no waiting room the third is dropped."),
    case("h-no-room-all-idle", True, [0, 10, 20], [5, 5, 5], 0),
    case("h-no-room-busy", True, [0, 1, 2, 3], [10, 1, 1, 1], 0),
    case("h-single", True, [7], [3], 5),
    case("h-exact-finish-tie", True, [0, 2, 2, 2, 4, 4], [2, 2, 1, 1, 1, 1], 1),
    case("h-huge-room", True, [0] * 10, [1] * 10, 100000),
    case("h-past-int", True, [10**9] * 4, [10**6] * 4, 3),
]
for i, (n, gap, dur, cap) in enumerate([(10, 3, 5, 1), (30, 2, 6, 2), (100, 5, 10, 3), (500, 4, 10, 0), (2000, 3, 8, 5), (3000, 10, 20, 50)]):
    tests.append(case(f"h-rand-{i}", True, *rand(rng, n, gap, dur, cap)))
tests.append(case("h-large-backlog", True, *rand(rng, 8000, 1, 10000, 100000)))
big = [10**9 - 5 + i // 400 for i in range(1500)]
tests.append(case("h-large-late", True, big, [10**6] * 1500, 1499))
(here / "tests.json").write_text(json.dumps(tests, separators=(",", ":")) + "\n")
print(len(tests), "tests")
