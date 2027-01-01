"""Regenerates tests.json deterministically from the Python reference solution, cross-checked
against a look at every post for every question."""
import json, random, importlib.util, pathlib

here = pathlib.Path(__file__).parent
spec = importlib.util.spec_from_file_location("solution", here / "solution.py")
mod = importlib.util.module_from_spec(spec); spec.loader.exec_module(mod)

def brute(steps):
    return "".join(
        "0" if any(p[0] == 0 and abs(p[1] - s[1]) <= s[2] for p in steps[:i]) else "1"
        for i, s in enumerate(steps) if s[0] == 1)


def case(id, hidden, steps, explanation=None):
    got = mod.Solution().stagesThatFit([list(s) for s in steps])
    if len(steps) <= 1000: assert got == brute(steps), id
    t = {"id": id, "hidden": hidden, "ctorArgs": [], "calls": [{"method": "stagesThatFit", "args": [steps]}], "expected": [got]}
    if explanation: t["explanation"] = explanation
    return t


def rand(rng, n, posts, low, high, reach):
    """About `posts` of the n steps put up a post."""
    return [[0, rng.randint(low, high)] if rng.random() < posts / n else [1, rng.randint(low, high), rng.randint(0, reach)] for _ in range(n)]


rng = random.Random(33)
B = 10**9
tests = [
    case("s1", False, [[1, 10, 4], [0, 13], [1, 10, 4], [1, 10, 2], [0, 8], [1, 10, 2]],
         "13 lies in 6 to 14 but not in 8 to 12, and 8 is on the edge of 8 to 12."),
    case("s2", False, [[1, 0, 5], [1, 3, 5], [0, -6], [1, 0, 5], [1, -1, 5]],
         "The first two stages overlap, but questions build nothing. The post at -6 is just outside -5 to 5 and on the edge of -6 to 4."),
    case("s3", False, [[0, 7], [0, 7], [1, 7, 0], [1, 8, 0], [1, 20, 12]],
         "With reach 0 the stage covers only its centre. The last one covers 8 to 32, next to the post at 7."),
    case("h-only-posts", True, [[0, 1], [0, 2]]),
    case("h-no-posts", True, [[1, 5, 3], [1, -B, B], [1, B, B]]),
    case("h-edges", True, [[0, 10], [0, 20]] + [[1, 15, r] for r in range(7)] + [[1, c, 2] for c in range(6, 25)]),
    case("h-bounds", True, [[0, -B], [0, B], [1, -B, 0], [1, B, 0], [1, B, B], [1, -B, B], [1, 0, B - 1], [1, 0, B], [1, -B + 1, 0], [1, B - 1, B]]),
    case("h-far-bounds", True, [[0, 1], [1, -B, B], [1, B, B - 1], [1, -B, B - 1], [1, B, B - 2], [0, -B], [1, B, B - 2], [1, 0, B - 1]]),
]
for i, a in enumerate([(16, 8, -12, 12, 3), (60, 15, -60, 60, 5), (300, 40, -400, 400, 12), (1000, 200, -3000, 3000, 15), (1000, 100, -B, B, 10**7)]):
    tests.append(case(f"h-rand-{i}", True, rand(rng, *a)))
tests.append(case("h-large-mixed", True, rand(rng, 2400, 800, -B, B, 10**6)))
# Posts on multiples of 20 and most stages in the gaps, so that a scan seldom stops early.
posts = [[0, 20 * i] for i in rng.sample(range(-4500, 4500), 4500)]
asks = [[1, 20 * rng.randint(-4500, 4500) + 10, rng.choice([7, 8, 9, 9, 9, 10])] for _ in range(4500)]
tests.append(case("h-large", True, posts + asks))
(here / "tests.json").write_text(json.dumps(tests, separators=(",", ":")) + "\n")
print(len(tests), "tests")
