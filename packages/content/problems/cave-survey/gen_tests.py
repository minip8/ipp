"""Regenerates tests.json deterministically from the Python reference solution, cross-checked
against paths from the entrance written as strings of L and R."""
import json, random, importlib.util, pathlib

here = pathlib.Path(__file__).parent
spec = importlib.util.spec_from_file_location("solution", here / "solution.py")
mod = importlib.util.module_from_spec(spec); spec.loader.exec_module(mod)

def brute(left, right):
    path = {0: ""}
    for _ in left:
        for i in list(path):
            if left[i] != -1: path[left[i]] = path[i] + "L"
            if right[i] != -1: path[right[i]] = path[i] + "R"
    assert len(path) == len(left)
    reach = lambda p: max((len(q) - len(p) + 1 for q in path.values() if q.startswith(p)), default=0)
    level = {p: abs(reach(p + "L") - reach(p + "R")) <= 1 for p in path.values()}
    return [[i, len(p), int(all(ok for q, ok in level.items() if q.startswith(p)))] for i, p in sorted(path.items(), key=lambda e: e[1])]


def case(id, hidden, left, right, explanation=None):
    got = mod.Solution().survey(list(left), list(right))
    assert len(got) == len(left) and max(r[1] for r in got) <= 2000, id
    if len(left) <= 60: assert got == brute(left, right), id
    t = {"id": id, "hidden": hidden, "ctorArgs": [], "calls": [{"method": "survey", "args": [left, right]}], "expected": [got]}
    if explanation: t["explanation"] = explanation
    return t


def grow(rng, n, spine, ahead):
    """A way down of `spine` chambers, then each new chamber goes to one of the `ahead` oldest free places below it."""
    names = [0] + rng.sample(range(1, n), n - 1)
    sides = [[-1] * n, [-1] * n]
    free = [(0, 0), (1, 0)]
    for k in range(1, n):
        side, i = free.pop(rng.randrange(min(ahead, len(free))))
        sides[side][names[i]] = names[k]
        free = [(0, k), (1, k)] if k <= spine else free + [(0, k), (1, k)]
    return sides


rng = random.Random(21)
full = lambda n: ([2 * i + 1 if 2 * i + 1 < n else -1 for i in range(n)], [2 * i + 2 if 2 * i + 2 < n else -1 for i in range(n)])
tests = [
    case("s1", False, [3, -1, -1, -1, 2], [1, 4, -1, -1, -1], "Chamber 1 has reaches 0 and 2, and chamber 0 has reaches 1 and 3. The other three are even."),
    case("s2", False, [1, 2, 3, -1, -1, -1], [4, -1, -1, -1, 5, -1],
         "The reaches of chamber 0 are 3 and 2, but chamber 1 below it has reaches 2 and 0. So neither of them is even."),
    case("s3", False, [-1], [-1], "Only the entrance, with no passages down."),
    case("h-two-left", True, [1, -1], [-1, -1]),
    case("h-full", True, *full(63)),
    case("h-almost-full", True, *full(36)),
    case("h-line", True, [-1] * 40, list(range(1, 40)) + [-1]),
    case("h-far-below", True, [1, 3, 5, -1, 7, -1, -1, 8, -1], [2, 4, 6, -1, -1, -1, -1, -1, -1]),
]
for i, (n, spine, ahead) in enumerate([(7, 0, 2), (15, 0, 3), (30, 0, 4), (60, 5, 4), (60, 0, 60), (800, 0, 20)]):
    tests.append(case(f"h-rand-{i}", True, *grow(rng, n, spine, ahead)))
tests.append(case("h-deep", True, *grow(rng, 2001, 2000, 1)))
tests.append(case("h-large", True, *grow(rng, 5500, 1900, 50)))
(here / "tests.json").write_text(json.dumps(tests, separators=(",", ":")) + "\n")
print(len(tests), "tests")
