"""Regenerates tests.json deterministically from the Python reference solution, cross-checked
against giving out the numbers in ascending order with a stack."""
import json, random, importlib.util, pathlib

here = pathlib.Path(__file__).parent
spec = importlib.util.spec_from_file_location("solution", here / "solution.py")
mod = importlib.util.module_from_spec(spec); spec.loader.exec_module(mod)


def ascending(wishes):
    """Number x goes to the waiting runner with the highest wish, then the lowest index."""
    bibs, todo, stack, x = [0] * len(wishes), sorted(range(len(wishes)), key=lambda i: (-wishes[i], i)), [], 0
    while todo or stack:
        if not stack: x = wishes[todo[-1]]
        while todo and wishes[todo[-1]] == x: stack.append(todo.pop())
        bibs[stack.pop()] = x
        x += 1
    return bibs


def one_by_one(wishes):
    taken = set()
    for w in wishes:
        while w in taken: w += 1
        taken.add(w)
    return taken


def case(id, hidden, wishes, explanation=None):
    assert 1 <= len(wishes) <= 1000 and all(1 <= w <= 10**9 for w in wishes)
    got = mod.Solution().bibNumbers(list(wishes))
    assert got == ascending(wishes), id
    assert set(got) == one_by_one(wishes), id
    t = {"id": id, "hidden": hidden, "ctorArgs": [], "calls": [{"method": "bibNumbers", "args": [wishes]}], "expected": [got]}
    if explanation: t["explanation"] = explanation
    return t


def rand(rng, n, top, low=1):
    return [rng.randint(low, top) for _ in range(n)]


rng = random.Random(89)
for _ in range(20000): case("fuzz", True, rand(rng, rng.randint(1, 9), rng.choice([2, 5, 12])))

tests = [
    case("s1", False, [7, 7, 7, 8], "Runner 3 is asked before runners 1 and 2 come to the front again, so runner 3 gets the 8. Runner 1 is ahead of runner 2 and gets the 9."),
    case("s2", False, [12, 5, 40], "All three numbers are different, so nobody is turned away."),
    case("s3", False, [3, 3, 4, 5, 3], "Runners 0, 2 and 3 get 3, 4 and 5 at once. Runners 1 and 4 are turned away at 3, then at 4, then at 5. Runner 1 is ahead and gets 6, and runner 4 gets 7."),
    case("h-one", True, [1]),
    case("h-pair", True, [2, 2]),
    case("h-pairs", True, [1, 1, 2, 2, 3, 3, 4, 4]),
    case("h-descending", True, [6, 5, 5, 4, 4, 3, 3, 3]),
    case("h-gap-filled", True, [10, 10, 10, 12, 20, 11, 20, 21]),
    case("h-highest", True, [10**9, 10**9, 10**9 - 1, 10**9, 10**9 - 1]),
    case("h-two-groups", True, [1] * 30 + [20] * 30),
    case("h-rand-0", True, rand(rng, 12, 8)),
    case("h-rand-1", True, rand(rng, 60, 40)),
    case("h-rand-2", True, rand(rng, 300, 10**9)),
    case("h-rand-3", True, rand(rng, 1000, 1000)),
    case("h-crowded", True, rand(rng, 1000, 50)),
    case("h-high-and-crowded", True, rand(rng, 1000, 10**9, 10**9 - 300)),
    case("h-all-same", True, [500] * 1000),
]
(here / "tests.json").write_text(json.dumps(tests, separators=(",", ":")) + "\n")
print(len(tests), "tests")
