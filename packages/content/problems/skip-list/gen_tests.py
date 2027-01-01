"""Regenerates tests.json deterministically from the Python reference solution, cross-checked
against a table of counts."""
import json, random, importlib.util, pathlib

here = pathlib.Path(__file__).parent
spec = importlib.util.spec_from_file_location("solution", here / "solution.py")
mod = importlib.util.module_from_spec(spec); spec.loader.exec_module(mod)
TOP = 20000


def brute(calls):
    copies, out = [0] * (TOP + 1), []
    for method, v in calls:
        if method == "add": copies[v] += 1; out.append(None)
        elif method == "search": out.append(copies[v] > 0)
        elif method == "atLeast": out.append(next((x for x in range(v, TOP + 1) if copies[x]), -1))
        else:
            out.append(copies[v] > 0)
            copies[v] -= copies[v] > 0
    return out


def case(id, hidden, calls, explanation=None):
    assert len(calls) <= 5 * 10**4 and all(0 <= v <= TOP for _, v in calls)
    s = mod.SkipList()
    got = [getattr(s, method)(v) for method, v in calls]
    assert got == brute(calls), id
    t = {"id": id, "hidden": hidden, "ctorArgs": [], "calls": [{"method": m, "args": [v]} for m, v in calls], "expected": got}
    if explanation: t["explanation"] = explanation
    return t


def each(method, values): return [(method, v) for v in values]


def rand(rng, n, low, high, weights):
    return [(rng.choices(("add", "erase", "search", "atLeast"), weights)[0], rng.randint(low, high)) for _ in range(n)]


rng = random.Random(1206)
up = list(range(100, 3100, 2))
shuffled = rng.sample(up, len(up))
tests = [
    case("s1", False, [("add", 40), ("add", 10), ("add", 40), ("atLeast", 11), ("erase", 40), ("search", 40), ("erase", 40), ("erase", 40), ("atLeast", 11), ("atLeast", 10)],
         "40 is stored twice, so it is still there after the first erase and gone after the second. The third finds nothing."),
    case("s2", False, [("search", 5), ("erase", 5), ("atLeast", 0), ("add", 5), ("atLeast", 0), ("atLeast", 5), ("atLeast", 6)],
         "The list is empty until 5 is added. From then on 5 is the smallest number that is at least 0 and at least 5, but nothing is 6 or more."),
    case("s3", False, [("add", 3), ("add", 1), ("add", 2), ("erase", 2), ("search", 2), ("atLeast", 2), ("erase", 2), ("add", 2), ("atLeast", 2)],
         "Without the 2, the smallest number from 2 up is 3. The second erase of 2 finds nothing and changes nothing."),
    case("h-ends", True, [("add", 0), ("add", TOP), ("search", 0), ("search", TOP), ("atLeast", 0), ("atLeast", 1), ("erase", 0), ("atLeast", 0), ("erase", TOP), ("atLeast", 0), ("search", 0), ("search", TOP)]),
    case("h-only-copies", True, each("add", [7] * 50) + [("atLeast", 7), ("atLeast", 8)] + each("erase", [7] * 51) + [("search", 7), ("add", 7), ("search", 7)]),
    case("h-copies-between", True, each("add", [5, 9, 5, 7, 7, 9, 5]) + each("erase", [7, 7, 7, 5]) + each("atLeast", [5, 6, 7, 9, 10]) + each("erase", [5, 5, 5]) + [("atLeast", 0)]),
    case("h-empty-and-refill", True, sum((each("add", range(r, r + 20)) + each("erase", range(r + 19, r - 1, -1)) + [("atLeast", 0)] for r in (0, 10, 5)), [])),
]
for i, a in enumerate([(40, 0, 5, (4, 3, 1, 2)), (200, 0, 12, (4, 4, 1, 2)), (400, 19900, TOP, (3, 3, 1, 3)), (600, 0, TOP, (5, 1, 1, 3)), (600, 1, 60, (2, 5, 1, 2))]):
    tests.append(case(f"h-rand-{i}", True, rand(rng, *a)))
tests += [
    case("h-large-increasing", True, each("add", up[:600]) + each("atLeast", up[550:600]) + each("erase", up[:590]) + each("atLeast", [0, up[590], up[599], up[599] + 1])),
    case("h-large-shuffled", True, each("add", shuffled[:700]) + each("atLeast", rng.sample(range(3200), 300)) + each("erase", rng.sample(shuffled, 400)) + each("search", rng.sample(up, 100))),
    case("h-large-copies", True, each("add", [500] * 400 + [499, 501]) + each("erase", [500] * 399) + [("search", 500), ("erase", 500), ("atLeast", 500), ("erase", 500)]),
]
(here / "tests.json").write_text(json.dumps(tests, separators=(",", ":")) + "\n")
print(len(tests), "tests")
