"""Regenerates tests.json deterministically from the Python reference solution run through
harness.py, cross-checked against arrays computed in full and a set of the (array, position) pairs
that each find needs."""
import json, random, pathlib

here = pathlib.Path(__file__).parent
env = {}
exec((here / "solution.py").read_text() + "\n" + (here / "harness.py").read_text(), env)

OPS = {"add": lambda v, x: v + x, "mul": lambda v, x: v * x, "min": min, "max": max}


def brute(values, calls):
    full, parent, number = [list(values)], [None], [0]  # every array ever made; number: id -> index
    needed, out = set(), []
    for method, args in calls:
        if method in ("map", "mapMany"):
            id, op, x = args[:3]
            at = number[id]
            for _ in range(args[3] if method == "mapMany" else 1):
                full.append([OPS[op](v, x) for v in full[at]])
                assert all(-2**31 <= v < 2**31 for v in full[-1])
                parent.append(at)
                at = len(full) - 1
            number.append(at)
            out.append(len(number) - 1)
        elif method == "find":
            row = full[number[args[0]]]
            pos = row.index(args[1]) if args[1] in row else -1
            at = number[args[0]]
            while parent[at] is not None:
                needed.update((at, i) for i in range(len(row) if pos < 0 else pos + 1))
                at = parent[at]
            out.append(pos)
        else:
            out.append(len(needed))
    assert len(needed) <= 2 * 10**5
    return out


def case(id, hidden, values, calls, explanation=None):
    o = env["DeferredArrayCheck"](list(values))
    got = [getattr(o, m)(*a) for m, a in calls]
    assert got == brute(values, calls), id
    t = {"id": id, "hidden": hidden, "ctorArgs": [values], "calls": [{"method": m, "args": a} for m, a in calls], "expected": got}
    if explanation: t["explanation"] = explanation
    return t


def rand(rng, n, ops, span, recent):
    """recent: how many of the newest arrays a new one may come from (small = long chains)."""
    values = [rng.randint(-span, span) for _ in range(n)]
    rows, calls = [values], []
    for _ in range(ops):
        r = rng.random()
        if r < 0.4:
            id = rng.randrange(max(0, len(rows) - recent), len(rows))
            big = max(map(abs, rows[id]), default=0)
            op = rng.choice(["add", "add", "min", "max"] + (["mul"] if big < 10**6 else []))
            x = rng.randint(-3, 3) if op == "mul" else rng.randint(-span, span)
            rows.append([OPS[op](v, x) for v in rows[id]])
            calls.append(("map", [id, op, x]))
        elif r < 0.85:
            id = rng.randrange(len(rows))
            hit = rows[id] and rng.random() < 0.8
            calls.append(("find", [id, rng.choice(rows[id]) if hit else rng.randint(-span, span)]))
        else:
            calls.append(("calls", []))
    return values, calls + [("calls", [])]


C = ("calls", [])
rng = random.Random(48)
tests = [
    case("s1", False, [4, 7, 1, 7], [("map", [0, "add", 1]), C, ("find", [1, 8]), C, ("map", [1, "mul", 10]), ("find", [2, 20]), C],
         "Array 1 is [5, 8, 2, 8] and array 2 is [50, 80, 20, 80]. The last find needs positions 0 to 2 of both; array 1 already had 0 and 1, so it makes 3 + 1 calls on top of the first 2."),
    case("s2", False, [1, 2, 3], [("map", [0, "mul", 2]), ("map", [1, "add", 1]), ("map", [1, "add", 5]), ("find", [2, 7]), C, ("find", [3, 11]), C, ("find", [3, 7]), C],
         "Arrays 2 and 3 both come from array 1, [2, 4, 6]. Finding 7 in [3, 5, 7] makes three calls in array 1 and three in array 2. Array 3, [7, 9, 11], then needs only its own three, and nothing is left to compute for the last find."),
    case("s3", False, [5, 5], [("map", [0, "min", 3]), ("find", [1, 5]), C, ("find", [0, 5]), C],
         "Array 1 is [3, 3]: both positions are computed before 5 is known to be missing. Array 0 still holds [5, 5] and has no function to call."),
    case("h-empty", True, [], [("map", [0, "add", 1]), ("find", [0, 1]), ("find", [1, 1]), C]),
    case("h-zero", True, [0, 3, 0], [("map", [0, "mul", 0]), ("map", [1, "add", 0]), ("find", [2, 0]), C, ("find", [2, 1]), C, ("find", [1, 0]), C]),
    case("h-never-asked", True, [1, 2], [("map", [0, "add", 1]), ("map", [1, "add", 1]), ("map", [0, "mul", 2]), ("find", [0, 2]), C]),
    case("h-child-first", True, [3, 1, 2], [("map", [0, "add", 1]), ("map", [1, "add", 1]), ("find", [2, 4]), C, ("find", [1, 2]), C, ("find", [1, 4]), C, ("find", [2, 3]), C]),
    case("h-limits", True, [2**31 - 1, -2**31, 0], [("map", [0, "max", -2**31]), ("map", [1, "min", 2**31 - 1]), ("find", [2, 0]), ("find", [2, -2**31]), C]),
]
for i, a in enumerate([(3, 20, 4, 3), (6, 60, 10, 50), (12, 200, 8, 2), (30, 400, 40, 400), (100, 600, 200, 5)]):
    tests.append(case(f"h-rand-{i}", True, *rand(rng, *a)))
tests += [
    case("h-many-branches", True, [i % 500 for i in range(1000)],
         [("mapMany", [0, "add", 1, 100])] + [("map", [1, "add", i]) for i in range(60)] + [("find", [i + 2, -1]) for i in range(60)] + [C]),
    case("h-repeat", True, list(range(1000)), [("mapMany", [0, "add", 1, 100])] + [("find", [1, 1099 - i % 3]) for i in range(150)] + [C]),
    case("h-long-chain", True, [9, 8, 7], [("mapMany", [0, "add", 1, 50000]), C, ("find", [1, 50009]), C, ("map", [1, "mul", 2]), ("find", [2, 100016]), C, ("find", [1, 50007]), C]),
]
(here / "tests.json").write_text(json.dumps(tests, separators=(",", ":")) + "\n")
print(len(tests), "tests")
