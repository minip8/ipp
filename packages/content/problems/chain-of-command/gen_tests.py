"""Regenerates tests.json deterministically from the Python reference solution, cross-checked
against memoised walks up the management chain."""
import json, random, importlib.util, pathlib

here = pathlib.Path(__file__).parent
spec = importlib.util.spec_from_file_location("solution", here / "solution.py")
mod = importlib.util.module_from_spec(spec); spec.loader.exec_module(mod)


def walk_up(manager, inform):
    memo = {}
    def t(i):
        path = []
        while i not in memo and manager[i] != -1:
            path.append(i); i = manager[i]
        base = memo.get(i, 0)
        for j in reversed(path):
            base += inform[manager[j]]; memo[j] = base
        return memo.get(path[0], base) if path else base
    return max(t(i) for i in range(len(manager)))


def case(id, hidden, manager, inform, explanation=None):
    got = mod.Solution().timeToInformAll(list(manager), list(inform))
    assert got == walk_up(manager, inform), id
    t = {"id": id, "hidden": hidden, "ctorArgs": [], "calls": [{"method": "timeToInformAll", "args": [manager, inform]}],
         "expected": [got]}
    if explanation: t["explanation"] = explanation
    return t


def random_tree(rng, n, hi, shape="random"):
    order = list(range(n)); rng.shuffle(order)
    manager = [0] * n
    manager[order[0]] = -1
    for k in range(1, n):
        if shape == "chain": p = k - 1
        elif shape == "star": p = 0
        else: p = rng.randrange(max(0, k - 50) if shape == "deep" else 0, k)
        manager[order[k]] = order[p]
    has = set(m for m in manager if m != -1)
    inform = [rng.randint(0, hi) if i in has else 0 for i in range(n)]
    return manager, inform


rng = random.Random(73)
tests = [
    case("s1", False, [2, 2, -1, 2, 0, 0], [4, 0, 1, 0, 0, 0], "2 tells 0, 1, 3 after 1 minute; 0 tells 4 and 5 after 4 more."),
    case("s2", False, [-1], [0], "Only the head: nobody to tell."),
    case("s3", False, [1, 2, 3, -1], [1, 2, 3, 4], "A chain 3 -> 2 -> 1 -> 0: 4 + 3 + 2 = 9."),
    case("h-wide-vs-deep", True, [-1, 0, 0, 1, 1, 2], [1, 10, 1, 0, 0, 0]),
    case("h-zero-times", True, [-1, 0, 0, 1], [0, 0, 0, 0]),
    case("h-head-not-zero", True, [3, 3, 3, -1, 0], [5, 0, 0, 2, 0]),
]
for i, (n, hi, shape) in enumerate([(10, 10, "random"), (100, 100, "random"), (1000, 1000, "deep"), (5000, 1000, "star")]):
    tests.append(case(f"h-rand-{i}", True, *random_tree(rng, n, hi, shape)))
tests.append(case("h-long-chain", True, *random_tree(rng, 20000, 9, "chain")))
tests.append(case("h-large-random", True, *random_tree(rng, 15000, 1000, "deep")))
(here / "tests.json").write_text(json.dumps(tests, separators=(",", ":")) + "\n")
print(len(tests), "tests")
