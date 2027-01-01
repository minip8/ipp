"""Regenerates tests.json deterministically from the Python reference solution, cross-checked
against a second planner that measures angles by their tangent (cross product against dot product)
and tries every (load, relay, band) triple."""
import json, math, random, importlib.util, pathlib, time

here = pathlib.Path(__file__).parent
spec = importlib.util.spec_from_file_location("solution", here / "solution.py")
mod = importlib.util.module_from_spec(spec); spec.loader.exec_module(mod)


def parts(corner, a, b):
    """(dot, |cross|^2) of the two directions from the corner."""
    x, y = [i - c for i, c in zip(a, corner)], [i - c for i, c in zip(b, corner)]
    cross = (x[1] * y[2] - x[2] * y[1], x[2] * y[0] - x[0] * y[2], x[0] * y[1] - x[1] * y[0])
    return sum(i * j for i, j in zip(x, y)), sum(c * c for c in cross)


def steep(s, r):
    d, c = parts(s, [2 * i for i in s], r)
    return d > 0 and c <= d * d


def blocked(s, r, o):
    d, c = parts(s, r, o)
    return d > 0 and 3 * c < d * d


def close(r, s, t):
    d, c = parts(r, s, t)
    return d > 0 and 97 * c < 3 * d * d


def brute(stations, relays, others, most):
    can = [[r for r, p in enumerate(relays) if steep(s, p) and not any(blocked(s, p, o) for o in others)] for s in stations]
    plan = [[-1, -1] for _ in stations]
    for _, i in sorted((len(c), i) for i, c in enumerate(can)):
        load = [sum(p[0] == r for p in plan) for r in range(len(relays))]
        options = [(load[r], r, b) for r in can[i] for b in range(4) if load[r] < most
                   and not any(plan[j] == [r, b] and close(relays[r], stations[i], stations[j]) for j in range(len(stations)))]
        if options: plan[i] = list(min(options)[1:])
    return plan


def valid(stations, relays, others, most):
    points = [tuple(p) for p in relays + others]
    return (1 <= len(stations) <= 1000 and len(relays) <= 100 and len(others) <= 20 and 1 <= most <= 50
            and all(abs(c) <= 5000 for p in stations + relays + others for c in p)
            and all(any(s) and tuple(s) not in points for s in stations))


def case(id, hidden, stations, relays, others, most, explanation=None):
    args = [stations, relays, others, most]
    assert valid(*args), id
    got = mod.Solution().planBeams(*json.loads(json.dumps(args)))
    if len(stations) <= 300: assert got == brute(*args), id
    t = {"id": id, "hidden": hidden, "ctorArgs": [], "calls": [{"method": "planBeams", "args": args}], "expected": [got]}
    if explanation: t["explanation"] = explanation
    return t


def on_shell(x, y, radius):
    """The point of the sphere above (x, y), rounded."""
    return [x, y, round(math.sqrt(radius * radius - x * x - y * y))]


def region(rng, n, m, k, width, most, towns=0):
    """Stations on a patch of ground, loose or in towns, relays some way above it, others far out."""
    spot = lambda w: (rng.randint(-w, w), rng.randint(-w, w))
    centres = [spot(width) for _ in range(towns)]
    stations = []
    for _ in range(n):
        x, y = spot(width)
        if centres:
            (cx, cy), (dx, dy) = rng.choice(centres), spot(14)
            x, y = cx + dx, cy + dy
        stations.append(on_shell(x, y, 640))
    return stations, [on_shell(*spot(width), rng.randint(695, 720)) for _ in range(m)], [on_shell(*spot(3000), 4800) for _ in range(k)], most


def turned(points, axes, signs):
    return [[p[a] * s for a, s in zip(axes, signs)] for p in points]


rng = random.Random(45)
seen = [0, 0, 0]  # not served, band above 0, others matter
for _ in range(1500):
    a = region(rng, rng.randint(1, 14), rng.randint(0, 5), rng.randint(0, 2), rng.choice([15, 40, 80]), rng.randint(1, 8))
    if not valid(*a): continue
    plan = brute(*a)
    assert mod.Solution().planBeams(*a) == plan, a
    seen[0] += [-1, -1] in plan; seen[1] += any(p[1] > 0 for p in plan); seen[2] += plan != brute(a[0], a[1], [], a[3])
for _ in range(1500):  # a tiny world, where exact 45 degrees and opposite directions are common
    a = [[[rng.randint(-3, 3) for _ in range(3)] for _ in range(rng.randint(1, hi))] for hi in (6, 4, 2)] + [rng.randint(1, 3)]
    if valid(*a): assert mod.Solution().planBeams(*a) == brute(*a), a
assert min(seen) > 100, seen

far = [[0, 0, 600], [0, 600, 0], [0, 0, -600], [-600, 0, 0], [400, 400, 400]]
big = region(rng, 700, 90, 3, 190, 9)
towns = region(rng, 1000, 100, 2, 150, 50, towns=12)
tests = [
    case("s1", False, [[0, 0, 600], [10, 0, 600], [60, 0, 600], [300, 0, 600]], [[0, 0, 700], [120, 0, 700]], [], 5,
         "Stations 0 and 1 have one usable relay and get bands 0 and 1 there. Station 2 has two and takes the idle one. Station 3 has none."),
    case("s2", False, [[0, 0, 600], [0, 0, 500]], [[0, 0, 700], [80, 0, 690]], [[0, 0, 4000]], 5,
         "Relay 0 is straight above both stations, exactly in the direction of the foreign one. Relay 1 is about 42 degrees from straight up for station 0. For station 1 it is only about 23 degrees from it, which is less than 30."),
    case("s3", False, [[0, 0, 600], [30, 0, 600], [-30, 0, 600]], [[0, 0, 700]], [], 2,
         "All three could use band 0, since they are about 17 degrees or more apart, but the relay serves only two stations. Equal counts go by index."),
    case("h-no-relays", True, [[1, 2, 3], [5, 5, 5]], [], [[9, 9, 9]], 1),
    case("h-exactly-45", True, [[0, 0, 600], [0, 600, 0], [-600, 0, 0], [0, 0, -600]], [[100, 0, 700], [101, 700, 0], [-700, 0, -100], [0, -99, -700]], [], 1),
    case("h-straight-below", True, [[0, 0, 600], [0, 0, 300]], [[0, 0, 500], [0, 0, -700]], [], 3),
    case("h-all-around", True, far, [[0, 0, 700], [0, 700, 10], [20, 0, -700], [-700, 30, 30], [480, 480, 480]], [], 1),
    case("h-opposite-foreign", True, [[0, 0, 600]], [[0, 0, 700]], [[0, 0, -4000], [0, 0, 100]], 1),
    case("h-five-together", True, [[i, 0, 600] for i in range(5)] + [[0, 60, 600]], [[0, 0, 700]], [], 50),
    case("h-five-together-two-relays", True, [[i, 0, 600] for i in range(10)], [[0, 0, 700], [5, 5, 700]], [], 4),
    case("h-same-place", True, [[0, 0, 600]] * 9, [[0, 0, 700], [10, 0, 700]], [], 50),
    case("h-relay-without-band", True, [[0, 0, 600]] * 4 + [[90, 0, 600], [91, 0, 600], [89, 0, 600], [88, 0, 600], [90, 1, 600], [45, 0, 600], [5, 0, 600]], [[0, 0, 700], [90, 0, 700]], [], 50),
    case("h-largest-numbers", True, [[-5000, -5000, -5000], [-4999, -5000, -5000], [-1, -1, -1], [1, 1, 1]], [[5000, 5000, 5000], [4999, 5000, 5000]], [[5000, -5000, 5000]], 3),
]
for i, a in enumerate([(30, 5, 1, 50, 6), (80, 12, 2, 90, 7), (200, 30, 2, 120, 8)]):
    tests.append(case(f"h-rand-{i}", True, *region(rng, *a)))
s, r, o, most = region(rng, 200, 40, 3, 110, 20, 5)
turn = lambda p: turned(p, (2, 0, 1), (-1, 1, -1))
tests += [
    case("h-towns-elsewhere", True, turn(s), turn(r), turn(o), most),
    case("h-large", True, *big),
    case("h-large-towns", True, *towns),
]
(here / "tests.json").write_text(json.dumps(tests, separators=(",", ":")) + "\n")
print(seen, len(tests), "tests", (here / "tests.json").stat().st_size)
for t in tests:
    start = time.time(); plan = mod.Solution().planBeams(*t["calls"][0]["args"])
    print(t["id"], plan if len(plan) < 12 else (sum(p[0] < 0 for p in plan), "not served"), round(time.time() - start, 3), "s")
