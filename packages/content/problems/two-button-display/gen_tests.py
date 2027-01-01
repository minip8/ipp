"""Regenerates tests.json deterministically from the Python reference solution, cross-checked
against a forward search for small targets and the recorded runs of presses for large ones."""
import json, random, importlib.util, pathlib

here = pathlib.Path(__file__).parent
spec = importlib.util.spec_from_file_location("solution", here / "solution.py")
mod = importlib.util.module_from_spec(spec); spec.loader.exec_module(mod)
solve = mod.Solution().canShow


def reach(a, b, top):
    seen, todo = {(a, b)}, [(a, b)]
    for p, q in todo:
        for s in ((p + q, q), (p, p + q)):
            if max(s) <= top and s not in seen: seen.add(s); todo.append(s)
    return seen


def runs(x, y):
    """The whole way back from (x, y), as (fixed side, fixed value, lowest, highest, step) runs."""
    out = [(0, x, y, y, 1)]
    while x != y and min(x, y) > 0:
        if x > y:
            k = (x - 1) // y
            out.append((1, y, x - k * y, x, y)); x -= k * y
        else:
            k = (y - 1) // x
            out.append((0, x, y - k * x, y, x)); y -= k * x
    return out


def member(a, b, x, y):
    for side, fixed, low, high, step in runs(x, y):
        same, other = (a, b) if side == 0 else (b, a)
        if same == fixed and other in range(low, high + 1, step): return True
    return False


for a in range(1, 13):
    for b in range(1, 13):
        seen = reach(a, b, 40)
        for x in range(1, 41):
            for y in range(1, 41):
                assert solve(a, b, x, y) == ((x, y) in seen) == member(a, b, x, y), (a, b, x, y)


def case(id, hidden, a, b, x, y, expected, explanation=None):
    got = solve(a, b, x, y)
    assert got == expected == member(a, b, x, y), id
    t = {"id": id, "hidden": hidden, "ctorArgs": [], "calls": [{"method": "canShow", "args": [a, b, x, y]}], "expected": [got]}
    if explanation: t["explanation"] = explanation
    return t


def press(rng, a, b, most):
    """Runs of presses for as long as both numbers stay within 10^9."""
    for i in range(1000):
        k = rng.randint(1, most)
        nxt = (a + k * b, b) if i % 2 else (a, b + k * a)
        if max(nxt) > 10**9: break
        a, b = nxt
    return a, b


rng = random.Random(300)
M = 10**9
tests = [
    case("s1", False, 2, 3, 7, 12, True, "Right, left, right: (2, 5), (7, 5), (7, 12)."),
    case("s2", False, 2, 3, 5, 5, False, "One press shows (5, 3) or (2, 5), and the numbers only grow from there. (5, 5) never appears."),
    case("s3", False, 4, 6, 4, 6, True, "No press is needed."),
    case("h-inside-a-run", True, 1, 4, 1, 10, True),
    case("h-below-start", True, 2, 9, 2, 5, False),
    case("h-swapped", True, 3, 5, 5, 3, False),
    case("h-equal-start", True, 6, 6, 18, 6, True),
    case("h-equal-target", True, 1, 1, M, M, False),
    case("h-long-run", True, 1, 1, M, 1, True),
    case("h-long-run-off", True, 3, 2, M, 2, False),
    case("h-two-long-runs", True, 7, 1, 31622, 31622 * 31621 + 1, True),
    case("h-from-large", True, M // 2, 1, M // 2, M // 2 + 1, True),
    case("h-common-divisor", True, 6, 10, 999999999, 35, False),
]
a, b = 1, 1
while a + b <= M: a, b = b, a + b
tests += [case("h-fibonacci", True, 1, 1, a, b, True), case("h-fibonacci-off", True, 1, 3, a, b, False)]
for i, (start, most) in enumerate([((3, 8), 3), ((17, 5), 40), ((120, 77), 2), ((9, 1000), 500)]):
    x, y = press(rng, *start, most)
    tests.append(case(f"h-reached-{i}", True, *start, x, y, True))
    near = next((start[0], start[1] + d) for d in range(1, 50) if not member(start[0], start[1] + d, x, y))
    tests.append(case(f"h-missed-{i}", True, *near, x, y, False))
(here / "tests.json").write_text(json.dumps(tests, separators=(",", ":")) + "\n")
print(len(tests), "tests")
