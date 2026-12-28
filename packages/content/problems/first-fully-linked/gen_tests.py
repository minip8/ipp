"""Regenerates tests.json deterministically from the Python reference solution, cross-checked
against a table of which station reaches which, rebuilt from the log for every time."""
import json, random, importlib.util, pathlib

here = pathlib.Path(__file__).parent
spec = importlib.util.spec_from_file_location("solution", here / "solution.py")
mod = importlib.util.module_from_spec(spec); spec.loader.exec_module(mod)

def brute(n, log):
    for now in sorted(t for t, *_ in log):
        last = {}  # link -> (time, up) of its latest change
        for t, up, a, b in log:
            if t <= now: last[frozenset((a, b))] = max(last.get(frozenset((a, b)), (-1, 0)), (t, up))
        reach = [[a == b or last.get(frozenset((a, b)), (0, 0))[1] == 1 for b in range(n)] for a in range(n)]
        for k in range(n):
            for a in range(n):
                for b in range(n):
                    if reach[a][k] and reach[k][b]: reach[a][b] = True
        if all(map(all, reach)): return now
    return -1


def case(id, hidden, n, log, explanation=None):
    got = mod.Solution().firstLinked(n, [list(e) for e in log])
    if n <= 8 and len(log) <= 60: assert got == brute(n, log), id
    t = {"id": id, "hidden": hidden, "ctorArgs": [], "calls": [{"method": "firstLinked", "args": [n, log]}], "expected": [got]}
    if explanation: t["explanation"] = explanation
    return t


def rand(rng, n, m, down, span):
    log = []
    for t in rng.sample(range(span + 1), m):
        a, b = rng.sample(range(n), 2)
        log.append([t, int(rng.random() >= down), a, b])
    return n, log


def shuffled(rng, log):
    log = list(log); rng.shuffle(log)
    return log


rng = random.Random(5)
for _ in range(3000):
    a = rand(rng, rng.randint(2, 5), rng.randint(0, 14), rng.choice([0, 0.3, 0.5]), 20)
    assert mod.Solution().firstLinked(*a) == brute(*a), a

# Most of the network stays up while the link to the last station never does until the end.
flap = [[i + 1, 1, i, i + 1] for i in range(198)] + [[300 + i, 1, i + 2, i] for i in range(100)]
for i in range(850):
    a = rng.randrange(198)
    flap += [[1000 + 2 * i, 0, a, a + 1], [1001 + 2 * i, 1, a + 1, a]]
flap.append([10**9, 1, 0, 199])
# Station 199 never gets a link.
gap = [[i + 1, 1, i, i + 1] for i in range(198)] + [[300 + i, 1, i, 99 - i] for i in range(48)]
for i in range(870):
    gap += [[1000 + 2 * i, 0, (i + 1) % 198, (i + 1) % 198 + 1], [1001 + 2 * i, 1, i % 198, i % 198 + 1]]
tests = [
    case("s1", False, 3, [[8, 1, 0, 1], [1, 1, 0, 1], [5, 1, 2, 1], [3, 0, 1, 0]], "At 5 only 1-2 is up. At 8 both 0-1 and 1-2 are up."),
    case("s2", False, 4, [[1, 1, 0, 1], [2, 1, 1, 2], [3, 1, 2, 0], [4, 0, 0, 1], [6, 1, 3, 0]],
         "Link 0-1 goes down at 4, but 0 and 1 still reach each other through 2. Station 3 joins at 6."),
    case("s3", False, 3, [[1, 1, 0, 1], [2, 1, 0, 1], [3, 0, 0, 1], [4, 1, 1, 2]],
         "The link 0-1 was already up at 2, so one change takes it down at 3. Station 0 is on its own from then on."),
    case("h-empty", True, 2, []),
    case("h-pair", True, 2, [[10**9, 1, 1, 0]]),
    case("h-time-zero", True, 2, [[5, 0, 0, 1], [0, 1, 0, 1]]),
    case("h-down-first", True, 3, [[1, 0, 0, 1], [2, 1, 0, 1], [3, 1, 1, 2], [4, 0, 1, 2]]),
    case("h-many-links-one-left-out", True, 6, [[i, 1, a, b] for i, (a, b) in enumerate((a, b) for a in range(5) for b in range(a))]),
    case("h-reversed-names", True, 3, [[4, 1, 1, 2], [2, 0, 1, 0], [1, 1, 0, 1], [9, 1, 0, 2]]),
]
for i, a in enumerate([(5, 12, 0.3, 50), (8, 60, 0.45, 1000), (8, 60, 0.3, 10**9), (60, 1500, 0.45, 10**9), (200, 2000, 0.2, 10**9), (200, 2000, 0, 10**6)]):
    tests.append(case(f"h-rand-{i}", True, *rand(rng, *a)))
tests.append(case("h-large-flapping", True, 200, shuffled(rng, flap)))
tests.append(case("h-large-never", True, 200, shuffled(rng, gap)))
(here / "tests.json").write_text(json.dumps(tests, separators=(",", ":")) + "\n")
print(len(tests), "tests", [t["expected"][0] for t in tests])
import time
for t in tests[-4:]:
    s = time.time(); mod.Solution().firstLinked(*t["calls"][0]["args"]); print(t["id"], round(time.time() - s, 3), "s")
