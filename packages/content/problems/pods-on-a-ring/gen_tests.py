"""Regenerates tests.json deterministically from the Python reference solution, cross-checked
against a walk over all pods and a scan of all points."""
import json, random, importlib.util, pathlib

here = pathlib.Path(__file__).parent
spec = importlib.util.spec_from_file_location("solution", here / "solution.py")
mod = importlib.util.module_from_spec(spec); spec.loader.exec_module(mod)

UP, DOWN = "healthy", "down"
LAP = 10**9 + 1


def brute(points, calls):
    n, up, last, out = len(points), [True] * len(points), -1, []
    for name, *args in calls:
        got = None
        if name == "setStatus":
            up[args[0]] = args[1] == UP
        elif not any(up):
            got = -1
        elif name == "next":
            got = last + 1
            while got == n or not up[got]: got = 0 if got == n else got + 1
            last = got
        else:
            got = min(((at - args[0]) % LAP, p) for p in range(n) if up[p] for at in points[p])[1]
        out.append(got)
    return out


def case(id, hidden, points, calls, explanation=None):
    o = mod.PodRouter([list(p) for p in points])
    got = [getattr(o, name)(*args) for name, *args in calls]
    if len(calls) <= 1000: assert got == brute(points, calls), id
    t = {"id": id, "hidden": hidden, "ctorArgs": [points], "calls": [{"method": c[0], "args": list(c[1:])} for c in calls], "expected": got}
    if explanation: t["explanation"] = explanation
    return t


def rand(rng, pods, each, span, n, flips, bias):
    """`flips` is the share of status changes, `bias` the chance that one of them is "healthy"."""
    flat = rng.sample(range(span), pods * each)
    points = [flat[i * each:(i + 1) * each] for i in range(pods)]
    calls = []
    for _ in range(n):
        if rng.random() < flips: calls.append(("setStatus", rng.randrange(pods), UP if rng.random() < bias else DOWN))
        elif rng.random() < 0.3: calls.append(("next",))
        else: calls.append(("route", rng.choice(flat) if rng.random() < 0.2 else rng.randrange(span)))
    return points, calls


N = ("next",)
rng = random.Random(20)
tests = [
    case("s1", False, [[10, 60], [30], [45, 80]],
         [N, ("setStatus", 1, DOWN), N, ("route", 20), ("route", 50), ("route", 81), ("setStatus", 1, UP), N, N, ("route", 20)],
         "While pod 1 is down, its turn is skipped and the user at 20 goes to pod 2; the user at 50 would go to pod 0 either way."),
    case("s2", False, [[5], [6], [7], [8]], [N, N, ("setStatus", 0, DOWN), N, N, N, ("setStatus", 0, UP), N, N],
         "Pod 0 going down changes nothing for pods 2 and 3, whose turn is next. After pod 3 the lowest healthy pod is 1. Pod 0 is then back, but its turn comes only after pod 3."),
    case("s3", False, [[100], [0]], [("route", 100), ("route", 101), ("setStatus", 0, DOWN), ("setStatus", 1, DOWN), N, ("route", 0), ("setStatus", 0, UP), ("route", 1), N],
         "A point exactly at the key counts, and after 100 the search goes on at 0. With both pods down the answer is -1."),
    case("h-one-pod", True, [[0]], [N, N, ("route", 0), ("route", 10**9), ("setStatus", 0, DOWN), N, ("setStatus", 0, DOWN), ("setStatus", 0, UP), N]),
    case("h-all-down-keeps-turn", True, [[1], [2], [3]], [N, N] + [("setStatus", p, DOWN) for p in range(3)] + [N, N, ("route", 2)] + [("setStatus", p, UP) for p in (2, 0, 1)] + [N, N, N]),
    case("h-last-used-goes-down", True, [[1], [2], [3], [4]], [N, N, ("setStatus", 1, DOWN), N, ("setStatus", 1, UP), N, N, N]),
    case("h-repeated-status", True, [[10, 20], [15]], [("setStatus", 0, UP), ("route", 5), ("setStatus", 0, DOWN), ("setStatus", 0, DOWN), ("route", 5), ("setStatus", 0, UP), ("setStatus", 0, UP), ("route", 16), N, N, N]),
    case("h-far-ends", True, [[0], [10**9]], [("route", 0), ("route", 1), ("route", 10**9), ("setStatus", 1, DOWN), ("route", 10**9), ("setStatus", 0, DOWN), ("setStatus", 1, UP), ("route", 0)]),
    case("h-several-down-in-a-row", True, [[10, 50], [20], [30], [40]], [("setStatus", 1, DOWN), ("setStatus", 2, DOWN), ("route", 11), ("setStatus", 3, DOWN), ("route", 11), ("route", 51), N, N, ("setStatus", 2, UP), ("route", 11), N]),
]
for i, a in enumerate([(3, 2, 20, 60, 0.3, 0.5), (8, 3, 60, 200, 0.3, 0.3), (20, 5, 10**9, 400, 0.1, 0.6), (40, 1, 100, 500, 0.5, 0.2)]):
    tests.append(case(f"h-rand-{i}", True, *rand(rng, *a)))
tests.append(case("h-large", True, *rand(rng, 600, 9, 10**6, 3000, 0.05, 0.5)))
(here / "tests.json").write_text(json.dumps(tests, separators=(",", ":")) + "\n")
print(len(tests), "tests")
