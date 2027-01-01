"""Regenerates tests.json deterministically from the Python reference solution, cross-checked
against a check of every pass on every day."""
import json, random, importlib.util, pathlib

here = pathlib.Path(__file__).parent
spec = importlib.util.spec_from_file_location("solution", here / "solution.py")
mod = importlib.util.module_from_spec(spec); spec.loader.exec_module(mod)

def count(passes, day):
    return sum(a <= day <= b for a, b in passes)


def case(id, hidden, passes, asked, explanation=None):
    book = mod.PassBook([list(p) for p in passes])
    got = [book.most()] + [book.valid(list(days)) for days in asked]
    if len(passes) <= 300:
        assert got[1:] == [[count(passes, d) for d in days] for days in asked], id
        if max(b for _, b in passes) <= 1000:
            assert got[0] == max(count(passes, d) for d in range(1001)), id
    calls = [{"method": "most", "args": []}] + [{"method": "valid", "args": [days]} for days in asked]
    t = {"id": id, "hidden": hidden, "ctorArgs": [passes], "calls": calls, "expected": got}
    if explanation: t["explanation"] = explanation
    return t


def rand(rng, n, q, span, longest):
    passes = []
    for _ in range(n):
        a = rng.randint(0, span - 1)
        passes.append([a, min(span, a + rng.randint(0, longest))])
    return passes, [[rng.randint(0, span) for _ in range(q)] for _ in range(2)]


rng = random.Random(21)
tests = [
    case("s1", False, [[3, 9], [5, 5], [5, 12], [9, 14]], [[9, 5, 10, 15, 1]],
         "Three passes are valid on day 5 and three on day 9. On day 10 only [5, 12] and [9, 14] are left, and on days 15 and 1 none is valid."),
    case("s2", False, [[2, 4], [4, 6], [7, 8]], [[4, 7], [6, 5]],
         "Day 4 is the last day of the first pass and the first day of the second, so both are valid. No other day has two."),
    case("s3", False, [[6, 8], [6, 8], [6, 8], [1, 2]], [[8, 2, 3]],
         "Three people hold the same pass, and each one counts. On day 3 nobody has a valid pass."),
    case("h-one-day", True, [[7, 7]], [[6, 7, 8, 7]]),
    case("h-ends-of-range", True, [[0, 10**9], [0, 0], [10**9, 10**9]], [[0, 1, 10**9 - 1, 10**9]]),
    case("h-no-days", True, [[1, 5], [2, 3]], [[], [2], []]),
    case("h-nested", True, [[i, 200 - i] for i in range(100)], [[0, 50, 99, 100, 101, 102, 150, 200, 201]]),
    case("h-chain", True, [[3 * i, 3 * i + 3] for i in range(100)], [list(range(0, 303))]),
    case("h-apart", True, [[2 * i, 2 * i] for i in range(100)], [list(range(0, 201))]),
    case("h-same", True, [[5, 9]] * 300, [[4, 5, 9, 10]]),
]
for i, a in enumerate([(6, 10, 12, 5), (30, 40, 40, 12), (100, 100, 60, 3), (200, 100, 1000, 300), (300, 100, 1000, 1000)]):
    tests.append(case(f"h-rand-{i}", True, *rand(rng, *a)))
tests.append(case("h-large", True, *rand(rng, 5500, 3500, 10**6, 10**6)))
(here / "tests.json").write_text(json.dumps(tests, separators=(",", ":")) + "\n")
print(len(tests), "tests")
