"""Regenerates tests.json deterministically from the Python reference solution, cross-checked
against looking up the last note for every length."""
import json, random, importlib.util, pathlib

here = pathlib.Path(__file__).parent
spec = importlib.util.spec_from_file_location("solution", here / "solution.py")
mod = importlib.util.module_from_spec(spec); spec.loader.exec_module(mod)
MAX = 10**9


def brute(stock, recounts):
    notes, out = stock + recounts, []
    for length in sorted({l for l, _ in notes}):
        last = [c for l, c in notes if l == length][-1]
        if last: out.append([length, last])
    return out


def case(id, hidden, stock, recounts, explanation=None):
    assert len(stock) <= 10**5 and len(recounts) <= 10**5
    assert all(1 <= l <= MAX for l, _ in stock + recounts)
    assert all(1 <= c <= MAX for _, c in stock) and all(0 <= c <= MAX for _, c in recounts)
    assert len({l for l, _ in stock}) == len(stock)
    got = mod.Solution().finalStock([list(s) for s in stock], [list(r) for r in recounts])
    if len(stock) + len(recounts) <= 1000: assert got == brute(stock, recounts), id
    t = {"id": id, "hidden": hidden, "ctorArgs": [], "calls": [{"method": "finalStock", "args": [stock, recounts]}], "expected": [got]}
    if explanation: t["explanation"] = explanation
    return t


def rand(rng, s, r, lengths, most, gone):
    """gone: the share of recounts that find nothing."""
    pool = rng.sample(range(1, lengths + 1), min(lengths, 2 * s + 2))
    stock = [[l, rng.randint(1, most)] for l in pool[:s]]
    return stock, [[rng.choice(pool), 0 if rng.random() < gone else rng.randint(1, most)] for _ in range(r)]


rng = random.Random(62)
tests = [
    case("s1", False, [[240, 12], [90, 5], [300, 7]], [[90, 0], [180, 4], [240, 9], [120, 0], [90, 2]],
         "90 ends with the last note, 2. 180 is new, 240 now has 9, and 300 was not counted again. 120 was never in stock."),
    case("s2", False, [[50, 3], [20, 8]], [[50, 3], [20, 1], [20, 0]], "Counting 50 again gives the same number, and it is not added. The last note for 20 says that none are left."),
    case("s3", False, [], [[7, 0], [7, 6], [5, 1]], "The yard starts empty. The first note changes nothing, the other two bring in lengths 7 and 5."),
    case("h-nothing", True, [], []),
    case("h-no-recounts", True, [[9, 1], [3, 2], [100, 3], [20, 4]], []),
    case("h-all-gone", True, [[4, 4], [2, 2], [6, 6]], [[2, 0], [6, 0], [4, 0], [4, 0]]),
    case("h-only-unknown-zeros", True, [[10, 1]], [[11, 0], [9, 0], [1, 0]]),
    case("h-back-and-forth", True, [[5, 5]], [[5, 0], [5, 5], [5, 0], [5, 7], [5, 0], [5, 1]]),
    case("h-limits", True, [[MAX, MAX], [1, MAX]], [[1, 1], [MAX - 1, MAX], [MAX, MAX]]),
    case("h-count-smaller-than-length", True, [[1000, 1], [999, 2], [998, 3]], [[997, 4], [1000, 5]]),
]
for i, a in enumerate([(3, 8, 6, 5, 0.4), (20, 60, 40, 100, 0.3), (100, 50, MAX, MAX, 0.2), (50, 700, 90, 10, 0.5), (300, 600, 1000, 1000, 0.9)]):
    tests.append(case(f"h-rand-{i}", True, *rand(rng, *a)))
tests += [
    case("h-large", True, *rand(rng, 2500, 4000, MAX, 99, 0.3)),
    case("h-large-few-lengths", True, *rand(rng, 30, 3000, 60, MAX, 0.3)),
]
(here / "tests.json").write_text(json.dumps(tests, separators=(",", ":")) + "\n")
print(len(tests), "tests")
