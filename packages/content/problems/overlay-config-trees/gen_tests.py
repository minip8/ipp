"""Regenerates tests.json deterministically from the Python reference solution, cross-checked
against a merge of the two sets of root-to-node paths."""
import itertools, json, random, importlib.util, pathlib

here = pathlib.Path(__file__).parent
spec = importlib.util.spec_from_file_location("solution", here / "solution.py")
mod = importlib.util.module_from_spec(spec); spec.loader.exec_module(mod)

def paths(rows):
    """{keys from the root: (value, positions from the root)}"""
    parent = {c: (i, k) for i, row in enumerate(rows) for k, c in enumerate(row[2:])}
    out = {}
    for i in range(len(rows)):
        keys, places, at = [], [], i
        while True:
            keys.append(rows[at][0])
            if at not in parent: break
            at, k = parent[at]; places.append(k)
        out[tuple(keys[::-1])] = (rows[i][1], tuple(places[::-1]))
    return out


def brute(base, patch):
    a, b = paths(base), paths(patch)
    if min(a, key=len) != min(b, key=len): return []
    def order(keys):  # at every level: base children first, each side in its own order
        steps = [keys[:i] for i in range(2, len(keys) + 1)]
        return [(0, a[s][1][-1]) if s in a else (1, b[s][1][-1]) for s in steps]
    return [[k[-1], (b.get(k) or a[k])[0]] for k in sorted(a.keys() | b.keys(), key=order)]


def case(id, hidden, base, patch, explanation=None):
    got = mod.Solution().overlay([list(r) for r in base], [list(r) for r in patch])
    if len(base) + len(patch) <= 1000: assert got == brute(base, patch), id
    t = {"id": id, "hidden": hidden, "ctorArgs": [], "calls": [{"method": "overlay", "args": [base, patch]}], "expected": [got]}
    if explanation: t["explanation"] = explanation
    return t


def tree(rng, n, keys, reach, root=0, top=99):
    """A node's parent is one of the `reach` nodes before it that still has a free key."""
    kids, key, used = [[] for _ in range(n)], [root], [set() for _ in range(n)]
    for i in range(1, n):
        p = rng.randint(max(0, i - reach), i - 1)
        while p and len(used[p]) == keys: p -= 1
        k = rng.choice([k for k in range(keys) if k not in used[p]]) if len(used[p]) < keys else keys + i
        used[p].add(k); key.append(k); kids[p].insert(rng.randint(0, len(kids[p])), i)
    return shuffled(rng, [[key[i], rng.randint(0, top), *kids[i]] for i in range(n)])


def shuffled(rng, rows):
    where = list(range(len(rows))); rng.shuffle(where)
    out = [None] * len(rows)
    for i, row in enumerate(rows): out[where[i]] = row[:2] + [where[c] for c in row[2:]]
    return out


def chain(n, value, branch=()):
    return [[7, value + i, *([i + 1] if i + 1 < n else []), *([n + branch.index(i)] if i in branch else [])] for i in range(n)] + [[8, i] for i in branch]


rng = random.Random(17)
for n, m in itertools.product(range(1, 9), repeat=2):
    for _ in range(25):
        x, y = tree(rng, n, 3, 4), tree(rng, m, 3, 4)
        assert mod.Solution().overlay(x, y) == brute(x, y)

star = lambda ks, v: [[0, v, *range(1, len(ks) + 1)]] + [[k, v + i] for i, k in enumerate(ks)]
wide = rng.sample(range(10**9), 6000)
tests = [
    case("s1", False, [[1, 10, 1, 2], [2, 20], [3, 30, 3], [4, 40]], [[3, 31, 2], [1, 11, 3, 0], [5, 51], [6, 61]],
         "Keys 1 and 3 are in both trees and take their values from patch. Under key 3, child 4 from base comes before the new child 5. Key 6 comes after everything from base."),
    case("s2", False, [[1, 5, 1], [2, 6]], [[2, 7, 1], [1, 8]], "The root of base has key 1 and the root of patch has key 2."),
    case("s3", False, [[4, 1, 1, 2], [5, 2, 3], [6, 3], [6, 4]], [[4, 9, 1], [6, 8, 2], [5, 7]],
         "Key 6 below the root matches and gains a child 5. The other nodes with keys 5 and 6 sit under different parents, so they are left alone."),
    case("h-single", True, [[0, 1]], [[0, 10**9]]),
    case("h-only-base-children", True, [[3, 1], [0, 2, 0, 2], [4, 3, 3], [3, 4]], [[0, 5]]),
    case("h-only-patch-children", True, [[0, 5]], [[3, 1], [0, 2, 2, 0], [4, 3, 3], [3, 4]]),
    case("h-reversed-children", True, star([1, 2, 3, 4, 5], 10), star([5, 9, 4, 3, 8, 1], 50)),
    case("h-same-key-down", True, chain(4, 10, (1,)), chain(6, 50, (1, 3))),
    case("h-roots-differ-large", True, tree(rng, 200, 5, 20, root=1), tree(rng, 200, 5, 20, root=2)),
]
for i, (n, m, keys, reach) in enumerate([(10, 10, 3, 5), (40, 60, 3, 40), (200, 200, 4, 150), (500, 400, 6, 30), (300, 700, 2, 700)]):
    tests.append(case(f"h-rand-{i}", True, tree(rng, n, keys, reach), tree(rng, m, keys, reach)))
tests += [
    case("h-deep", True, chain(2800, 0, (1700,)), shuffled(rng, chain(2500, 5000, (2499,)))),
    case("h-wide", True, star(wide[:1800], 0), star(wide[1000:2800][::-1], 3000)),
    case("h-large", True, tree(rng, 2000, 8, 1500), tree(rng, 2000, 8, 1500)),
]
(here / "tests.json").write_text(json.dumps(tests, separators=(",", ":")) + "\n")
print(len(tests), "tests")
