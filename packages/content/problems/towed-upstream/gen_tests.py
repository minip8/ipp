"""Regenerates tests.json deterministically from the Python reference solution, cross-checked
against relaxing every channel until nothing changes, and on tiny inputs against every route."""
import json, random, importlib.util, itertools, pathlib

here = pathlib.Path(__file__).parent
spec = importlib.util.spec_from_file_location("solution", here / "solution.py")
mod = importlib.util.module_from_spec(spec); spec.loader.exec_module(mod)


def relax(n, channels, start, goal):
    cost = {start: 0}
    for _ in range(n):
        for up, down, fee in channels:
            for a, b, c in ((up, down, 0), (down, up, fee)):
                if a in cost and cost[a] + c < cost.get(b, 10**18): cost[b] = cost[a] + c
    return cost.get(goal, -1)


def every_route(n, channels, start, goal):
    if start == goal: return 0
    def hop(a, b):
        return min([0 for c in channels if c[:2] == [a, b]] + [c[2] for c in channels if c[:2] == [b, a]], default=10**18)
    others = [s for s in range(n) if s not in (start, goal)]
    best = min(sum(hop(a, b) for a, b in zip((start, *mid), (*mid, goal)))
               for k in range(len(others) + 1) for mid in itertools.permutations(others, k))
    return best if best < 10**18 else -1


def case(id, hidden, n, channels, start, goal, explanation=None):
    assert 1 <= n <= 3 * 10**4 and len(channels) <= 3 * 10**4 and 0 <= start < n and 0 <= goal < n, id
    assert all(0 <= u < n and 0 <= d < n and u != d and 1 <= f <= 10**9 for u, d, f in channels), id
    args = [n, channels, start, goal]
    got = mod.Solution().cheapestTrip(n, [list(c) for c in channels], start, goal)
    if n * len(channels) <= 50000: assert got == relax(*args), id
    if n <= 6: assert got == every_route(*args), id
    t = {"id": id, "hidden": hidden, "ctorArgs": [], "calls": [{"method": "cheapestTrip", "args": args}], "expected": [got]}
    if explanation: t["explanation"] = explanation
    return t


def rand(rng, n, m, top):
    channels = []
    for _ in range(m):
        up, down = rng.sample(range(n), 2)
        channels.append([up, down, rng.randint(1, top)])
    return channels


def chain(rng, n, top, against):
    """One line of channels from stage names[0] to names[-1], listed in random order."""
    names = list(range(n)); rng.shuffle(names)
    channels = [[b, a, rng.randint(1, top)] if rng.random() < against else [a, b, rng.randint(1, top)]
                for a, b in zip(names, names[1:])]
    rng.shuffle(channels)
    return n, channels, names[0], names[-1]


def grid(rng, rows, cols, closed):
    """Down and right with the water, up and left against it for 1, from the last cell to the first."""
    blocked = {(r, c) for r in range(rows) for c in range(cols) if rng.random() < closed} - {(0, 0), (rows - 1, cols - 1)}
    channels = [[r * cols + c, a * cols + b, 1] for r in range(rows) for c in range(cols)
                for a, b in ((r + 1, c), (r, c + 1))
                if a < rows and b < cols and (r, c) not in blocked and (a, b) not in blocked]
    return rows * cols, channels, rows * cols - 1, 0


rng = random.Random(23)
tests = [
    case("s1", False, 5, [[1, 0, 5], [1, 2, 7], [4, 2, 2], [3, 0, 1], [4, 3, 8], [2, 3, 6]], 0, 4,
         "Towed from 0 to 1 for 5, drift to 2, towed to 4 for 2."),
    case("s2", False, 4, [[1, 0, 3], [0, 2, 9], [2, 3, 9], [3, 1, 9]], 0, 1,
         "Drifting from 0 to 2, 3 and 1 is free, and being towed straight from 0 to 1 would cost 3."),
    case("s3", False, 4, [[0, 1, 2], [3, 2, 2]], 0, 3, "No channel joins stages 0 and 1 to stages 2 and 3."),
    case("h-one-stage", True, 1, [], 0, 0),
    case("h-no-channels", True, 2, [], 1, 0),
    case("h-same-stage", True, 3, [[0, 1, 4], [1, 2, 4]], 1, 1),
    case("h-parallel", True, 3, [[1, 0, 9], [1, 0, 4], [1, 0, 6], [2, 1, 3], [1, 2, 8], [2, 1, 5]], 0, 2),
    case("h-many-small", True, 6, [[5, 0, 10], [1, 0, 2], [2, 1, 2], [3, 2, 2], [4, 3, 2], [5, 4, 1]], 0, 5),
    case("h-big-fees", True, 40, [[i + 1, i, 10**9] for i in range(39)], 0, 39),
]
for i in range(300):
    n = rng.randint(2, 6)
    case(f"check-{i}", True, n, rand(rng, n, rng.randint(0, 2 * n), rng.choice([2, 20])), *rng.choices(range(n), k=2))
for i, (n, m, top) in enumerate([(8, 14, 10), (30, 50, 100), (100, 180, 10**9), (200, 240, 1)]):
    channels = rand(rng, n, m, top)
    far = max(range(n), key=lambda s: relax(n, channels, 0, s) if s else -1)
    tests.append(case(f"h-rand-{i}", True, n, channels, 0, far))
deltas = [grid(rng, 15, 15, 0.35) for _ in range(60)]
tests.append(case("h-grid", True, *max(deltas, key=lambda d: relax(*d))))
tests.append(case("h-large-chain", True, *chain(rng, 4000, 1000, 0.5)))
n = 4000
channels = rand(rng, n, 7000, 1000)
tests.append(case("h-large", True, n, channels, *max((rng.sample(range(n), 2) for _ in range(40)),
                                                     key=lambda p: mod.Solution().cheapestTrip(n, channels, *p))))
assert [t["expected"][0] for t in tests[:3]] == [7, 0, -1]
(here / "tests.json").write_text(json.dumps(tests, separators=(",", ":")) + "\n")
print(len(tests), "tests", [t["expected"][0] for t in tests])
