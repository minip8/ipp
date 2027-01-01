"""Regenerates tests.json deterministically from the Python reference solution, cross-checked
against taking out the next letter to deliver one at a time."""
import json, random, importlib.util, pathlib

here = pathlib.Path(__file__).parent
spec = importlib.util.spec_from_file_location("solution", here / "solution.py")
mod = importlib.util.module_from_spec(spec); spec.loader.exec_module(mod)

def brute(houses):
    bag, out = list(houses), []
    while bag:
        north = [h for h in bag if h // 2 * 2 == h]
        out.append(min(north or bag))
        bag.remove(out[-1])
    return out


def case(id, hidden, houses, explanation=None):
    got = mod.Solution().arrange(list(houses))
    if len(houses) <= 600: assert got == brute(houses), id
    t = {"id": id, "hidden": hidden, "ctorArgs": [], "calls": [{"method": "arrange", "args": [houses]}], "expected": [got]}
    if explanation: t["explanation"] = explanation
    return t


def rand(rng, n, far): return [rng.randint(-far, far) for _ in range(n)]


rng = random.Random(636)
for _ in range(300): case("check", True, rand(rng, rng.randint(0, 9), 6))
M = 10**9
tests = [
    case("s1", False, [7, 4, -3, 10, 4, 1, -6], "The even numbers are -6, 4, 4 and 10, and the odd numbers are -3, 1 and 7."),
    case("s2", False, [5, -1, 3], "There are no even numbers, so only the south side is walked."),
    case("s3", False, [1, 0, -2, -1], "0 is even. On each side the negative number is further west and comes first."),
    case("h-empty", True, []),
    case("h-one", True, [-7]),
    case("h-all-even", True, [8, -2, 0, 8, -10, 6]),
    case("h-same", True, [3] * 20 + [2] * 20),
    case("h-in-order", True, list(range(-20, 21, 2)) + list(range(-19, 20, 2))),
    case("h-wrong-way", True, list(range(39, -40, -2)) + list(range(40, -41, -2))),
    case("h-extremes", True, [M, -M, M - 1, 1 - M, 1, -1, 0]),
    case("h-odd-negative", True, [-h for h in range(1, 60, 2)] + [2]),
]
for i, (n, far) in enumerate([(30, 10), (200, 50), (600, M), (600, 3)]):
    tests.append(case(f"h-rand-{i}", True, rand(rng, n, far)))
tests.append(case("h-large", True, rand(rng, 16000, 999)))
(here / "tests.json").write_text(json.dumps(tests, separators=(",", ":")) + "\n")
print(len(tests), "tests")
