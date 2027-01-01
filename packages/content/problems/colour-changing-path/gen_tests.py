"""Regenerates tests.json deterministically from the Python reference solution, cross-checked
against a walk from every lantern."""
import itertools, json, random, importlib.util, pathlib

here = pathlib.Path(__file__).parent
spec = importlib.util.spec_from_file_location("solution", here / "solution.py")
mod = importlib.util.module_from_spec(spec); spec.loader.exec_module(mod)

def brute(parent, colours):
    n, best = len(parent), 0
    near = [[] for _ in range(n)]
    for i in range(1, n):
        near[i].append(parent[i]); near[parent[i]].append(i)
    for start in range(n):
        todo = [(start, -1, 1)]
        while todo:
            node, before, length = todo.pop()
            best = max(best, length)
            todo += [(k, node, length + 1) for k in near[node] if k != before and colours[k] != colours[node]]
    return best


def case(id, hidden, parent, colours, explanation=None):
    assert len(parent) == len(colours), id
    got = mod.Solution().longestPath(list(parent), colours)
    if len(parent) <= 500: assert got == brute(parent, colours), id
    t = {"id": id, "hidden": hidden, "ctorArgs": [], "calls": [{"method": "longestPath", "args": [parent, colours]}], "expected": [got]}
    if explanation: t["explanation"] = explanation
    return t


def tree(rng, n, back):
    """Hangs each lantern from one of the `back` before it, then shuffles all numbers but 0."""
    names = [0] + rng.sample(range(1, n), n - 1)
    parent = [-1] * n
    for i in range(1, n):
        parent[names[i]] = names[rng.randint(max(0, i - back), i - 1)]
    return parent


def paint(rng, n, letters):
    return "".join(rng.choice(letters) for _ in range(n))


for n in range(1, 6):
    for above in itertools.product(*[range(i) for i in range(1, n)]):
        for colours in itertools.product("abc", repeat=n):
            assert mod.Solution().longestPath([-1, *above], "".join(colours)) == brute([-1, *above], colours)
rng = random.Random(17)
for _ in range(2000):
    n = rng.randint(2, 12)
    parent, colours = tree(rng, n, rng.randint(1, n)), paint(rng, n, "abc")
    assert mod.Solution().longestPath(parent, colours) == brute(parent, colours), (parent, colours)

tests = [
    case("s1", False, [-1, 0, 0, 1, 1, 3], "aabbca", "Lanterns 5, 3, 1, 4 have the colours a, b, a, c."),
    case("s2", False, [-1, 0, 0, 0], "zzzz", "All lanterns have the same colour, so no path can have two of them."),
    case("s3", False, [-1, 2, 0, 0, 3], "xyzyx", "Lanterns 1, 2, 0, 3, 4 have the colours y, z, x, y, x. That is all of them."),
    case("h-single", True, [-1], "q"),
    case("h-pair", True, [-1, 0], "ab"),
    case("h-star", True, [-1] + [0] * 9, "abababcaab"),
    case("h-no-fork", True, [-1, 0, 1, 1, 2, 3, 4, 5], "babbaabb"),
    case("h-below-equal", True, [-1, 0, 1, 2, 2, 3, 4, 0], "aaabbaab"),
    case("h-numbers-upwards", True, [-1, 2, 3, 4, 5, 0], "ababab"),
]
for i, (n, back, letters) in enumerate([(12, 4, "ab"), (60, 60, "abc"), (300, 3, "ab"), (500, 5, "abcdefgh"), (500, 20, "abcdefghijklmnopqrstuvwxyz")]):
    tests.append(case(f"h-rand-{i}", True, tree(rng, n, back), paint(rng, n, letters)))
tests.append(case("h-large-star", True, [-1] + [0] * 19999, "m" + paint(rng, 19999, "mn")))
tests.append(case("h-large-bushy", True, tree(rng, 9000, 9000), paint(rng, 9000, "abcd")))
tests.append(case("h-large-long", True, tree(rng, 8000, 4), paint(rng, 8000, "abcdefghijklmnopqrstuvwxyz")))
# One line, every neighbour different except at one place.
deep = "ab" * 12500
tests.append(case("h-deep", True, list(range(-1, 24999)), deep[:7001] + deep[7000:-1]))
assert tests[-1]["expected"] == [25000 - 7001]
(here / "tests.json").write_text(json.dumps(tests, separators=(",", ":")) + "\n")
print(len(tests), "tests")
