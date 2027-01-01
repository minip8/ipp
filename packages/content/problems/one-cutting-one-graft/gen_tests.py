"""Regenerates tests.json deterministically from the Python reference solution, cross-checked against
building every grafted tree in full and comparing the trees pairwise by matching their children."""
import json, random, importlib.util, pathlib, time

here = pathlib.Path(__file__).parent
spec = importlib.util.spec_from_file_location("solution", here / "solution.py")
mod = importlib.util.module_from_spec(spec); spec.loader.exec_module(mod)


def nested(parent, node):
    return [nested(parent, c) for c, p in enumerate(parent) if p == node]


def same(a, b):
    """Sameness is an equivalence, so each child may take the first free partner."""
    if len(a) != len(b): return False
    free = list(b)
    for x in a:
        k = next((k for k, y in enumerate(free) if same(x, y)), None)
        if k is None: return False
        free.pop(k)
    return True


def brute(garden, donor):
    kinds = []
    for leaf in set(range(len(garden))) - set(garden):
        for cut in range(len(donor)):
            # Copy all of donor behind garden and hang the cut node under the leaf; the rest is not reached.
            n = len(garden)
            joined = garden + [p + n if p >= 0 else -2 for p in donor]
            joined[n + cut] = leaf
            tree = nested(joined, garden.index(-1))
            if not any(same(tree, k) for k in kinds): kinds.append(tree)
    return len(kinds)


def is_tree(parent):
    if parent.count(-1) != 1 or not all(-1 <= p < len(parent) for p in parent): return False
    reached = [parent.index(-1)]
    for node in reached: reached += [c for c, p in enumerate(parent) if p == node]
    return len(reached) == len(parent)


slowest = 0


def case(id, hidden, garden, donor, explanation=None):
    global slowest
    assert 1 <= len(garden) <= 60 and 1 <= len(donor) <= 60 and is_tree(garden) and is_tree(donor), id
    start = time.perf_counter()
    got = mod.Solution().countTrees(list(garden), list(donor))
    slowest = max(slowest, time.perf_counter() - start)
    if len(garden) * len(donor) <= 400: assert got == brute(garden, donor), id
    t = {"id": id, "hidden": hidden, "ctorArgs": [], "calls": [{"method": "countTrees", "args": [garden, donor]}], "expected": [got]}
    if explanation: t["explanation"] = explanation
    return t


def shuffled(rng, parent):
    """The same tree with its nodes renumbered."""
    to = list(range(len(parent))); rng.shuffle(to)
    out = [0] * len(parent)
    for i, p in enumerate(parent): out[to[i]] = to[p] if p >= 0 else -1
    return out


def rand(rng, n, reach):
    """Parents among the last `reach` nodes: 1 is a path, a large number a bushy tree."""
    return shuffled(rng, [-1] + [rng.randint(max(0, i - reach), i - 1) for i in range(1, n)])


def path(n): return list(range(-1, n - 1))
def star(n): return [-1] + [0] * (n - 1)
def comb(n): return [-1] + [i - 1 if i % 2 else max(0, i - 2) for i in range(1, n)]  # a path with a leaf at each node
def binary(n): return [-1] + [(i - 1) // 2 for i in range(1, n)]


rng = random.Random(441)
for _ in range(600):
    a, b = (rand(rng, rng.randint(1, 9), rng.choice([1, 2, 3, 9])) for _ in range(2))
    assert mod.Solution().countTrees(list(a), list(b)) == brute(a, b), (a, b)

# The two branches of the root have the same numbers of children at every depth, but different shapes.
twins = [-1, 0, 1, 1, 2, 2, 3, 4, 0, 8, 8, 9, 9, 10, 13]
tests = [
    case("s1", False, [-1, 0, 0], [2, 2, -1, 1], "The cuttings are a single node (twice), a node with one child, and the whole tree. Both leaves give the same results."),
    case("s2", False, [-1, 0, 0, 1], [-1], "The cutting is a single node. Under node 2 it makes two branches of two nodes each; under node 3 it makes branches of one and three nodes."),
    case("s3", False, [-1], [1, 2, -1], "The only node of the garden is a leaf. The cuttings are paths of one, two and three nodes."),
    case("h-single", True, [-1], [-1]),
    case("h-star", True, star(60), star(60)),
    case("h-path", True, path(60), path(60)),
    case("h-binary", True, shuffled(rng, binary(60)), shuffled(rng, binary(60))),
    case("h-perfect", True, binary(31), shuffled(rng, binary(31))),
    case("h-same-depth-other-kind", True, [-1, 0, 0, 1, 1, 2, 3, 5], [-1, 0, 0, 1]),
    case("h-order-of-children", True, [-1, 0, 0, 1, 2, 2], [-1, 0, 0, 1, 1, 2, 5, 6, 3]),
    case("h-alike-by-counts", True, twins, shuffled(rng, twins)),
]
for i, (n, m, reach) in enumerate([(20, 20, 3), (40, 50, 4), (60, 60, 60), (60, 60, 6), (60, 60, 2)]):
    tests.append(case(f"h-rand-{i}", True, rand(rng, n, reach), rand(rng, m, reach)))
tests.append(case("h-most-results", True, shuffled(rng, comb(60)), shuffled(rng, path(60))))
tests.append(case("h-comb", True, comb(60), shuffled(rng, comb(59))))
(here / "tests.json").write_text(json.dumps(tests, separators=(",", ":")) + "\n")
print(len(tests), "tests, slowest", round(slowest, 3), "s", [t["expected"][0] for t in tests])
