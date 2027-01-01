"""Regenerates tests.json deterministically from the Python reference solution, cross-checked against
acting out every plan, and on large trees against the shortcut of notes.md."""
import json, random, importlib.util, pathlib, time

here = pathlib.Path(__file__).parent
spec = importlib.util.spec_from_file_location("solution", here / "solution.py")
mod = importlib.util.module_from_spec(spec); spec.loader.exec_module(mod)


def top_down(parent):
    children = [[] for _ in parent]
    for i, p in enumerate(parent):
        if p >= 0: children[p].append(i)
    order = [parent.index(-1)]
    for u in order: order += children[u]
    return order


def brute(parent, gems, wages):
    order, best = top_down(parent), None
    above = []
    for i in range(len(parent)):
        chain, p = set(), parent[i]
        while p >= 0: chain.add(p); p = parent[p]
        above.append(chain)
    for plan in range(2 ** len(parent)):
        held, gain = list(gems), 0
        for u in order:
            if plan >> u & 1:
                gain += held[u] // 2
                for w in range(len(parent)):
                    if u in above[w]: held[w] //= 2
            else:
                gain += held[u] - wages
        best = gain if best is None else max(best, gain)
    return best


def shortcut(parent, gems, wages):
    blast_all = [0] * len(parent)
    for i, g in enumerate(gems):
        u, g = i, g // 2
        while u >= 0 and g:
            blast_all[u] += g
            u, g = parent[u], g // 2
    hand = [g - wages for g in gems]
    for u in reversed(top_down(parent)):
        hand[u] = max(hand[u], blast_all[u])
        if parent[u] >= 0: hand[parent[u]] += hand[u]
    return hand[parent.index(-1)]


slowest = 0


def case(id, hidden, parent, gems, wages, explanation=None):
    global slowest
    n = len(parent)
    assert 1 <= n <= 3 * 10**4 and len(gems) == n and 0 <= wages <= 10**9 and all(0 <= g <= 10**9 for g in gems), id
    assert parent.count(-1) == 1 and all(-1 <= p < n for p in parent) and len(top_down(parent)) == n, id
    start = time.perf_counter()
    got = mod.Solution().mostGems(list(parent), list(gems), wages)
    slowest = max(slowest, time.perf_counter() - start)
    assert got == shortcut(parent, gems, wages), id
    if n <= 10: assert got == brute(parent, gems, wages), id
    t = {"id": id, "hidden": hidden, "ctorArgs": [], "calls": [{"method": "mostGems", "args": [parent, gems, wages]}], "expected": [got]}
    if explanation: t["explanation"] = explanation
    return t


def tree(rng, n, reach):
    """Parents among the last `reach` chambers, then renumbered: 1 is a chain, a large number a bushy tree."""
    to = list(range(n)); rng.shuffle(to)
    parent = [-1] * n
    for i in range(1, n): parent[to[i]] = to[rng.randint(max(0, i - reach), i - 1)]
    return parent


rng = random.Random(442)
for _ in range(700):
    n, top = rng.randint(1, 8), rng.choice([3, 20, 100])
    a = tree(rng, n, rng.choice([1, 2, 8])), [rng.randint(0, top) for _ in range(n)], rng.randint(0, top)
    assert mod.Solution().mostGems(*a) == brute(*a) == shortcut(*a), a

# The worst size the constraints allow, for time only.
for reach in (1, 3, 30000): case("limit", True, tree(rng, 30000, reach), [rng.randint(0, 10**9) for _ in range(30000)], 3 * 10**8)

tests = [
    case("s1", False, [-1, 0, 0, 1], [10, 60, 9, 21], 15, "-5 and 45 by hand, then 4 and 10 with dynamite, as in the table."),
    case("s2", False, [2, 2, -1], [7, 12, 5], 20, "Dynamite everywhere: 2 in the entrance chamber 2, which leaves 3 and 6 in the others, and then 1 and 3."),
    case("s3", False, [-1, 0], [8, 3], 0, "Digging costs nothing, so everything is taken by hand."),
    case("h-single", True, [-1], [9], 4),
    case("h-single-empty", True, [-1], [0], 5),
    case("h-tie", True, [-1, 0, 1], [10, 10, 10], 5),
    case("h-poor-entrance", True, [1, 2, 3, -1], [1000, 0, 0, 0], 200),
    case("h-not-worth-it", True, [1, 2, 3, -1], [1000, 0, 0, 0], 450),
    case("h-high-wages", True, tree(rng, 200, 3), [rng.randint(0, 10**6) for _ in range(200)], 10**9),
    case("h-star", True, [-1] + [0] * 300, [5] + [rng.randint(0, 99) for _ in range(300)], 40),
    case("h-sum-64-bit", True, tree(rng, 300, 300), [10**9] * 300, 1),
]
for i, (n, reach, top, wages) in enumerate([(10, 2, 50, 12), (60, 2, 1000, 200), (400, 5, 10**9, 4 * 10**8), (1000, 1, 10**6, 450000)]):
    tests.append(case(f"h-rand-{i}", True, tree(rng, n, reach), [rng.randint(0, top) for _ in range(n)], wages))
tests.append(case("h-large", True, tree(rng, 3500, 4), [rng.randint(0, 10**9) for _ in range(3500)], 6 * 10**8))
# Empty chambers in between keep the numbers short, so the chain can be long.
tests.append(case("h-deep-chain", True, tree(rng, 14000, 1), [rng.choice([0, 0, 9, 800]) for _ in range(14000)], 210))
(here / "tests.json").write_text(json.dumps(tests, separators=(",", ":")) + "\n")
print(len(tests), "tests, slowest", round(slowest, 3), "s", [t["expected"][0] for t in tests])
