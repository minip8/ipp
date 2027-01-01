"""Regenerates tests.json deterministically from the Python reference solution, cross-checked
against a look at the last k readings after every call."""
import json, random, importlib.util, pathlib

here = pathlib.Path(__file__).parent
spec = importlib.util.spec_from_file_location("solution", here / "solution.py")
mod = importlib.util.module_from_spec(spec); spec.loader.exec_module(mod)

def brute(target, k, readings):
    return [n >= k and readings[n - k:n].count(target) == k for n in range(1, len(readings) + 1)]


def case(id, hidden, target, k, readings, explanation=None):
    o = mod.TargetWatch(target, k)
    got = [o.add(r) for r in readings]
    assert got == brute(target, k, readings), id
    t = {"id": id, "hidden": hidden, "ctorArgs": [target, k], "calls": [{"method": "add", "args": [r]} for r in readings], "expected": got}
    if explanation: t["explanation"] = explanation
    return t


def rand(rng, n, target, k, miss):
    """miss: how often a reading is not the target."""
    return target, k, [target + rng.choice([-1, 1]) if rng.random() < miss else target for _ in range(n)]


rng = random.Random(663)
tests = [
    case("s1", False, 70, 3, [70, 70, 70, 70, 69, 70], "The last three readings are all 70 after the third and the fourth reading. The 69 is among the last three from then on."),
    case("s2", False, 5, 1, [5, 4, 5, 5], "With k = 1 only the newest reading matters."),
    case("s3", False, 2, 2, [3, 3, 3, 2, 2], "The 3s are equal to each other but not to the target. Only after the last reading are the last two both 2."),
    case("h-too-few", True, 1, 10**9, [1] * 50),
    case("h-exactly-k", True, 8, 50, [8] * 50),
    case("h-zero-target", True, 0, 3, [0, 0, 0, 1, 0, 0, 0, 0]),
    case("h-negative", True, -10**9, 2, [10**9, -10**9, -10**9, 10**9, -10**9, -10**9, -10**9]),
    case("h-never", True, 7, 1, [6, 8, -7, 0, 77]),
    case("h-miss-every-k", True, 4, 5, ([4] * 4 + [9]) * 10),
    case("h-hit-every-k", True, 4, 5, ([4] * 5 + [9]) * 10),
]
for i, (n, target, k, miss) in enumerate([(40, 3, 2, 0.4), (200, -6, 4, 0.2), (500, 1000, 12, 0.08), (800, 21, 100, 0.01)]):
    tests.append(case(f"h-rand-{i}", True, *rand(rng, n, target, k, miss)))
tests.append(case("h-large", True, 1, 1500, [1] * 2200 + [0] + [1] * 1800))
(here / "tests.json").write_text(json.dumps(tests, separators=(",", ":")) + "\n")
print(len(tests), "tests")
