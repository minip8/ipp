"""Regenerates tests.json deterministically from the Python reference solution, cross-checked
against every possible chain (tiny cases) and repeated relaxation (small cases)."""
import json, random, importlib.util, pathlib

here = pathlib.Path(__file__).parent
spec = importlib.util.spec_from_file_location("solution", here / "solution.py")
mod = importlib.util.module_from_spec(spec); spec.loader.exec_module(mod)


def price(i, j):
    return (i - j) ** 2 if i else 0


def all_chains(contacts):
    found = []

    def walk(person, met, paid):
        if person == len(contacts) - 1: found.append(paid)
        for other in contacts[person]:
            if other not in met: walk(other, met | {other}, paid + price(person, other))

    walk(0, {0}, 0)
    return min(found, default=-1)


def relax(contacts):
    cost = [0] + [float("inf")] * (len(contacts) - 1)
    for _ in contacts:
        for i, row in enumerate(contacts):
            for j in row: cost[j] = min(cost[j], cost[i] + price(i, j))
    return -1 if cost[-1] == float("inf") else cost[-1]


def case(id, hidden, contacts, explanation=None):
    n = len(contacts)
    assert 1 <= n <= 2000 and sum(map(len, contacts)) <= 2 * 10**4
    for i, row in enumerate(contacts):
        assert len(set(row)) == len(row) and i not in row and all(0 <= j < n for j in row)
    got = mod.Solution().fewestBiscuits([list(r) for r in contacts])
    if n <= 7: assert got == all_chains(contacts), id
    if n <= 100: assert got == relax(contacts), id
    t = {"id": id, "hidden": hidden, "ctorArgs": [], "calls": [{"method": "fewestBiscuits", "args": [contacts]}], "expected": [got]}
    if explanation: t["explanation"] = explanation
    return t


def rand(rng, n, total, reach):
    """About `total` contacts, each at most `reach` ranks away."""
    rows = [set() for _ in range(n)]
    for _ in range(total):
        i = rng.randrange(n)
        j = rng.randint(max(0, i - reach), min(n - 1, i + reach))
        if i != j: rows[i].add(j)
    return [rng.sample(sorted(r), len(r)) for r in rows]


def chain(n, order):
    rows = [[] for _ in range(n)]
    for a, b in zip(order, order[1:]): rows[a].append(b)
    return rows


rng = random.Random(147)
for _ in range(1500):
    n = rng.randint(1, 7)
    case("check", True, rand(rng, n, rng.randint(0, 3 * n), rng.randint(1, 6)))

n = 2000
middle = [p for k in range(1, n // 2) for p in (k, n - 1 - k)]
zigzag = case("h-low-high-low", True, chain(n, [0, *middle, n - 1]))
assert zigzag["expected"][0] > 2.6 * 10**9

tests = [
    case("s1", False, [[1, 2], [4], [3, 0], [4], []],
         "Through 2 and 3 you pay 0 + 1 + 1. Through 1 you would pay 0 + 9."),
    case("s2", False, [[3], [4], [1], [2], []],
         "The only chain is 0, 3, 2, 1, 4. It costs 0 + 1 + 1 + 9."),
    case("s3", False, [[1], [2, 0], [1], [1, 2]], "Nobody you can meet knows person 3."),
    case("h-one", True, [[]]),
    case("h-two", True, [[1], [0]]),
    case("h-two-apart", True, [[], [0]]),
    case("h-direct", True, [[1, 5], [2], [3], [4], [5], []]),
    case("h-only-to-helper", True, [[1], [0], [0, 1, 3], [0]]),
    case("h-small-steps", True, [[1], [11, 2], *[[i + 1] for i in range(2, 11)], []]),
    case("h-improved-later", True, [[1, 6], [7, 8], [1], [2], [3], [4], [5], [8], []]),
]
for i, (n, total, reach) in enumerate([(12, 30, 11), (60, 150, 59), (100, 500, 8)]):
    tests.append(case(f"h-rand-{i}", True, rand(rng, n, total, reach)))
tests.append(zigzag)
n = 2000
tests.append(case("h-next-two", True, [[j for j in (i + 2, i + 1) if j < n] for i in range(n)]))
tests.append(case("h-far-apart", True, rand(rng, n, 3500, n)))
near = rand(rng, n, 12000, 25)
near[0] = [1, 2]
tests.append(case("h-large", True, near))
(here / "tests.json").write_text(json.dumps(tests, separators=(",", ":")) + "\n")
print(len(tests), "tests")
print([(t["id"], t["expected"][0]) for t in tests])
