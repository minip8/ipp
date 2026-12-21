"""Regenerates tests.json deterministically from the Python reference solution, cross-checked
against the merged order computed round by round."""
import json, random, importlib.util, pathlib

here = pathlib.Path(__file__).parent
spec = importlib.util.spec_from_file_location("solution", here / "solution.py")
mod = importlib.util.module_from_spec(spec); spec.loader.exec_module(mod)


def merged(lists):
    out, r = [], 0
    while any(r < len(l) for l in lists):
        out += [l[r] for l in lists if r < len(l)]; r += 1
    return out


def case(id, hidden, lists, calls, explanation=None):
    it = mod.RoundRobinIterator([list(l) for l in lists])
    expected = [getattr(it, c)() for c in calls]
    # Cross-check: next() values follow the merged order and peek() shows the next one.
    order, k = merged(lists), 0
    for c, e in zip(calls, expected):
        if c == "next": assert e == order[k], id; k += 1
        elif c == "peek": assert e == order[k], id
        else: assert e == (k < len(order)), id
    t = {"id": id, "hidden": hidden, "ctorArgs": [lists], "calls": [{"method": c, "args": []} for c in calls],
         "expected": expected}
    if explanation: t["explanation"] = explanation
    return t


def drain(rng, lists, p_peek=0.2, p_has=0.2):
    total, calls = sum(map(len, lists)), []
    left = total
    while left:
        r = rng.random()
        if r < p_peek: calls.append("peek")
        elif r < p_peek + p_has: calls.append("hasNext")
        else: calls.append("next"); left -= 1
    calls.append("hasNext")
    return calls


rng = random.Random(59)
ex = [[1, 2, 3], [], [4], [5, 6]]
tests = [
    case("s1", False, ex, ["next", "next", "peek", "next", "next", "next", "hasNext", "next", "hasNext"], "1, 4, 5, then 2 (skipping the empty and finished lists), 6, 3."),
    case("s2", False, [[7, 8]], ["hasNext", "peek", "peek", "next", "peek", "next", "hasNext"], "peek never moves the iterator."),
    case("s3", False, [[], []], ["hasNext"], "Nothing to iterate."),
    case("h-equal-lengths", True, [[1, 2], [3, 4], [5, 6]], ["next"] * 6 + ["hasNext"]),
    case("h-one-long", True, [[i for i in range(50)], [100], [200]], drain(rng, [[i for i in range(50)], [100], [200]])),
    case("h-empty-first", True, [[], [], [9], [], [10, 11]], ["peek", "next", "next", "peek", "next", "hasNext"]),
    case("h-negatives", True, [[-10**9, 10**9], [0]], ["next", "next", "next", "hasNext"]),
]
for i, (k, maxlen) in enumerate([(3, 4), (10, 10), (60, 20), (250, 6)]):
    lists = [[rng.randint(-10**9, 10**9) for _ in range(rng.randint(0, maxlen))] for _ in range(k)]
    tests.append(case(f"h-rand-{i}", True, lists, drain(rng, lists)))
# Many lists that run out early and one that keeps going: a per-call scan over all lists is slow.
lists = [[i] for i in range(1200)] + [[rng.randint(0, 9) for _ in range(3000)]]
tests.append(case("h-large-skip", True, lists, drain(rng, lists, 0.05, 0.05)))
(here / "tests.json").write_text(json.dumps(tests, separators=(",", ":")) + "\n")
print(len(tests), "tests")
