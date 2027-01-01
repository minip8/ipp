"""Regenerates tests.json deterministically from the Python reference solution, cross-checked
against listing both ways down from downstream links."""
import json, random, importlib.util, pathlib

here = pathlib.Path(__file__).parent
spec = importlib.util.spec_from_file_location("solution", here / "solution.py")
mod = importlib.util.module_from_spec(spec); spec.loader.exec_module(mod)


def way(down, s):
    out = [s]
    while out[-1] in down: out.append(down[out[-1]])
    return out


def case(id, hidden, tree, a, b, explanation=None):
    left, right, mouth = tree
    down = {c: i for arm in (left, right) for i, c in enumerate(arm) if c != -1}
    depth = [-1] * len(left); depth[mouth] = 0; todo = [mouth]
    for s in todo:
        for c in (left[s], right[s]):
            if c != -1: assert depth[c] == -1, id; depth[c] = depth[s] + 1; todo.append(c)
    assert len(todo) == len(left) == len(right) and max(depth) <= 400, id
    got = mod.Solution().meetingPoint(left, right, mouth, a, b)
    other = way(down, b)
    assert got == next(s for s in way(down, a) if s in other), id
    t = {"id": id, "hidden": hidden, "ctorArgs": [], "calls": [{"method": "meetingPoint", "args": [left, right, mouth, a, b]}], "expected": [got]}
    if explanation: t["explanation"] = explanation
    return t


def grow(rng, n, reach):
    """A random river: each new station joins a free arm of one of the last `reach` stations with one."""
    names = list(range(n)); rng.shuffle(names)
    left, right = [-1] * n, [-1] * n
    free = [(names[0], left), (names[0], right)]
    for s in names[1:]:
        at, arm = free.pop(rng.randrange(max(0, len(free) - reach), len(free)))
        arm[at] = s
        free += [(s, left), (s, right)]
    return left, right, names[0]


def line(n, arm):
    up = [i + 1 for i in range(n - 1)] + [-1]
    return (up, [-1] * n, 0) if arm == 0 else ([-1] * n, up, 0)


def fork(n):
    """Two arms of n stations each above station 2n, which is the mouth."""
    left = [i + 1 if i not in (n - 1, 2 * n - 1) else -1 for i in range(2 * n)] + [0]
    return left, [-1] * (2 * n) + [n], 2 * n


rng = random.Random(384)
for _ in range(3000):
    n = rng.randint(1, 9)
    case("tiny", True, grow(rng, n, rng.choice([1, 2, 20])), rng.randrange(n), rng.randrange(n))

river = ([-1, 4, -1, 0, -1, 2], [-1, 5, -1, 1, -1, -1], 3)
tests = [
    case("s1", False, river, 4, 2, "The boat from 4 passes 4, 1, 3 and the boat from 2 passes 2, 5, 1, 3. Station 1 is the first that is on both ways."),
    case("s2", False, river, 2, 5, "The boat from 2 passes station 5, where the other boat starts."),
    case("s3", False, river, 4, 0, "The boat from 0 passes only 0 and then the mouth, station 3."),
    case("h-single", True, ([-1], [-1], 0), 0, 0),
    case("h-same", True, river, 2, 2),
    case("h-at-mouth", True, river, 3, 4),
    case("h-line-left", True, line(401, 0), 400, 170),
    case("h-line-right", True, line(401, 1), 23, 400),
    case("h-fork", True, fork(400), 399, 799),
]
for i, (n, reach) in enumerate([(15, 30), (60, 3), (300, 6), (1000, 2000)]):
    tree = grow(rng, n, reach)
    tests.append(case(f"h-rand-{i}", True, tree, rng.randrange(n), rng.randrange(n)))
big = grow(rng, 10000, 10**5)
down = {c: i for arm in big[:2] for i, c in enumerate(arm) if c != -1}
pairs = [rng.sample(range(10000), 2) for _ in range(300)]
deepest = lambda p: next(i for i, (x, y) in enumerate(zip(way(down, p[0])[::-1] + [-1], way(down, p[1])[::-1] + [-2])) if x != y)
tests.append(case("h-large", True, big, *max(pairs, key=deepest)))
(here / "tests.json").write_text(json.dumps(tests, separators=(",", ":")) + "\n")
print(len(tests), "tests", [t["expected"][0] for t in tests])
