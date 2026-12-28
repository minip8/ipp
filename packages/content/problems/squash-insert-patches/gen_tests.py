"""Regenerates tests.json deterministically from the Python reference solution, cross-checked
against applying both patches to a real list."""
import itertools, json, random, importlib.util, pathlib

here = pathlib.Path(__file__).parent
spec = importlib.util.spec_from_file_location("solution", here / "solution.py")
mod = importlib.util.module_from_spec(spec); spec.loader.exec_module(mod)

def apply(items, patch):
    items = list(items)
    for index, value in patch:
        assert index <= len(items)
        items.insert(index, value)
    return items


def brute(first, second):
    top = max([p[0] for p in first + second], default=0)
    original = [None] * (top + 1)
    final = apply(apply(original, first), second)
    return [[i, v] for i, v in enumerate(final) if v is not None]


def case(id, hidden, first, second, explanation=None):
    got = mod.Solution().squash([list(p) for p in first], [list(p) for p in second])
    for patch in (first, second, got): assert all(a[0] < b[0] for a, b in zip(patch, patch[1:])), id
    if all(p[0] <= 50000 for p in first + second): assert got == brute(first, second), id
    t = {"id": id, "hidden": hidden, "ctorArgs": [], "calls": [{"method": "squash", "args": [first, second]}], "expected": [got]}
    if explanation: t["explanation"] = explanation
    return t


def rand(rng, n, span, values=99):
    return [[i, rng.randint(0, values)] for i in sorted(rng.sample(range(span), n))]


subsets = [[[i, i + 10] for i in range(6) if m >> i & 1] for m in range(64)]
for a, b in itertools.product(subsets, repeat=2):
    b = [[i, v + 10] for i, v in b]
    assert mod.Solution().squash(a, b) == brute(a, b)

rng = random.Random(67)
top = 10**9
tests = [
    case("s1", False, [[1, 70], [2, 80]], [[0, 90], [3, 60]],
         "The final list starts 90, x, 70, 60, 80, where x is the first number of the original list."),
    case("s2", False, [[2, 5]], [[2, 6], [3, 7]], "After first, 5 stands at position 2. The patch second puts 6 and 7 at positions 2 and 3, so 5 ends at position 4."),
    case("s3", False, [[0, 1], [4, 2]], [[1, 3], [6, 4]],
         "3 lands between 1 and the original numbers and moves 2 from position 4 to 5. The 4 lands right behind 2 and moves nothing that was inserted."),
    case("h-both-empty", True, [], []),
    case("h-first-empty", True, [], [[0, 1], [5, 2], [6, 3]]),
    case("h-second-empty", True, [[0, 1], [5, 2], [6, 3]], []),
    case("h-all-before", True, [[3, 1], [4, 2], [9, 3]], [[0, 4], [1, 5], [2, 6]]),
    case("h-all-after", True, [[0, 1], [1, 2], [2, 3]], [[3, 4], [4, 5], [50, 6]]),
    case("h-same-indices", True, [[i, i] for i in range(0, 20, 2)], [[i, 100 + i] for i in range(0, 20, 2)]),
    case("h-chain-of-pushes", True, [[1, 1], [2, 2], [3, 3]], [[i, 10 + i] for i in range(1, 12)]),
    case("h-equal-values", True, [[i, 7] for i in range(1, 12, 3)], [[i, 7] for i in range(0, 15, 4)]),
    case("h-far", True, [[0, top], [top - 1, 0], [top, 1]], [[1, 5], [top - 5, 6]]),
]
for i, (n, m, span) in enumerate([(8, 8, 20), (40, 60, 120), (300, 200, 900), (1000, 1000, 1100)]):
    tests.append(case(f"h-rand-{i}", True, rand(rng, n, span), rand(rng, m, span)))
tests += [
    case("h-dense-large", True, rand(rng, 2500, 5000), rand(rng, 2500, 7500)),
    case("h-large", True, rand(rng, 2500, top, top), rand(rng, 2500, top, top)),
]
(here / "tests.json").write_text(json.dumps(tests, separators=(",", ":")) + "\n")
print(len(tests), "tests")
