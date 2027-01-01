"""Regenerates tests.json deterministically from the Python reference solution, cross-checked
against adding up the metres covered in each second of braking."""
import json, random, importlib.util, pathlib
from fractions import Fraction

here = pathlib.Path(__file__).parent
spec = importlib.util.spec_from_file_location("solution", here / "solution.py")
mod = importlib.util.module_from_spec(spec); spec.loader.exec_module(mod)


def brute(speed, distance, deceleration):
    covered, v = Fraction(0), speed
    while v >= deceleration:
        covered += v - Fraction(deceleration, 2)
        v -= deceleration
    covered += Fraction(v, 2) * Fraction(v, deceleration)  # the last, shorter stretch
    return covered >= distance


for v in range(25):
    for d in range(40):
        for a in range(1, 12):
            assert mod.Solution().mustBrake(v, d, a) == brute(v, d, a), (v, d, a)


def case(id, hidden, speed, distance, deceleration, explanation=None):
    assert 0 <= speed <= 10**9 and 0 <= distance <= 10**9 and 1 <= deceleration <= 10**9, id
    got = mod.Solution().mustBrake(speed, distance, deceleration)
    if speed // deceleration <= 5000: assert got == brute(speed, distance, deceleration), id
    t = {"id": id, "hidden": hidden, "ctorArgs": [], "calls": [{"method": "mustBrake", "args": [speed, distance, deceleration]}], "expected": [got]}
    if explanation: t["explanation"] = explanation
    return t


rng = random.Random(41)
tests = [
    case("s1", False, 30, 500, 1, "The train stops after 450 metres, 50 metres before the moose."),
    case("s2", False, 30, 450, 1, "The stopping distance is exactly the distance that is left, which counts as having to brake."),
    case("s3", False, 7, 5, 5, "The train stops after 4.9 metres, which is less than 5."),
    case("h-above-by-a-bit", True, 11, 6, 10),
    case("h-standing-far", True, 0, 1, 1),
    case("h-standing-at-moose", True, 0, 0, 3),
    case("h-moving-at-moose", True, 1, 0, 10**9),
    case("h-half-metre-short", True, 1, 1, 1),
    case("h-32-bit-wrap-left", True, 65536, 1000, 1),
    case("h-32-bit-wrap-right", True, 40000, 65536, 32768),
    # speed^2 = 2 * deceleration * distance - 1, far too large for a double to tell apart
    case("h-short-by-one", True, 318281039, 225058681, 225058681),
    case("h-over-by-one", True, 768398401, 543339720, 543339720),
    case("h-largest-right", True, 10**9, 10**9, 10**9),
    case("h-largest-tie", True, 10**9, 5 * 10**8, 10**9),
    case("h-far-and-weak", True, 44721, 10**9, 1),
    case("h-far-and-weak-enough", True, 44722, 10**9, 1),
]
assert 318281039**2 - 2 * 225058681**2 == -1 and 768398401**2 - 2 * 543339720**2 == 1
for i in range(4):
    a, v = rng.randint(1, 10**4), rng.randint(10**5, 10**6)
    tests.append(case(f"h-rand-{i}", True, v, v * v // (2 * a) + i % 2, a))
(here / "tests.json").write_text(json.dumps(tests, separators=(",", ":")) + "\n")
print(len(tests), "tests", [t["expected"][0] for t in tests])
