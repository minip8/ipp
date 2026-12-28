"""Regenerates tests.json deterministically from the Python reference solution, cross-checked
against walking the tree from every possible root."""
import json, random, importlib.util, pathlib

here = pathlib.Path(__file__).parent
spec = importlib.util.spec_from_file_location("solution", here / "solution.py")
mod = importlib.util.module_from_spec(spec); spec.loader.exec_module(mod)

def brute(colours, edges):
    n = len(colours)
    adj = [[] for _ in range(n)]
    for a, b in edges: adj[a].append(b); adj[b].append(a)
    good = []
    for r in range(n):
        todo, ok = [(r, -1)], True
        while todo and ok:
            v, up = todo.pop()
            kids = [w for w in adj[v] if w != up]
            ok = len(kids) <= 2 and all(colours[w] == (colours[v] + 1) % 3 for w in kids)
            todo += [(w, v) for w in kids]
        if ok: good.append(r)
    assert len(good) <= 1
    return good[0] if good else -1


def case(id, hidden, colours, edges, explanation=None):
    got = mod.Solution().findRoot(list(colours), [list(e) for e in edges])
    if len(colours) <= 200: assert got == brute(colours, edges), id
    t = {"id": id, "hidden": hidden, "ctorArgs": [], "calls": [{"method": "findRoot", "args": [colours, edges]}], "expected": [got]}
    if explanation: t["explanation"] = explanation
    return t


def build(rng, n, start, path=False):
    """A valid tree with shuffled names."""
    parent, depth, kids = [-1], [0], [0]
    for v in range(1, n):
        p = v - 1 if path else rng.randrange(n)
        while p >= v or kids[p] == 2: p = rng.randrange(v)
        parent.append(p); depth.append(depth[p] + 1); kids[p] += 1; kids.append(0)
    name = list(range(n)); rng.shuffle(name)
    colours = [0] * n
    for v in range(n): colours[name[v]] = (start + depth[v]) % 3
    edges = [[name[v], name[parent[v]]][:: rng.choice([1, -1])] for v in range(1, n)]
    rng.shuffle(edges)
    return colours, edges


rng = random.Random(2)
tests = [
    case("s1", False, [1, 0, 1, 2], [[0, 1], [1, 2], [2, 3]], "Node 1 has colour 0, its children have colour 1 and its grandchild has colour 2."),
    case("s2", False, [0, 1, 0], [[0, 1], [1, 2]], "Node 1 would have to be a child of both node 0 and node 2."),
    case("s3", False, [2, 0, 0, 0], [[0, 1], [0, 2], [0, 3]], "The colours only allow node 0 as the root, and it would have three children."),
    case("h-one", True, [2], []),
    case("h-pair", True, [0, 2], [[0, 1]]),
    case("h-same-colour", True, [1, 1], [[0, 1]]),
    case("h-inner-three", True, [0, 1, 2, 2, 2], [[0, 1], [1, 2], [1, 3], [1, 4]]),
]
for i, n in enumerate([5, 12, 40, 120, 200]):
    colours, edges = build(rng, n, i % 3)
    tests.append(case(f"h-valid-{i}", True, colours, edges))
    bad = list(colours); bad[rng.randrange(n)] = rng.randrange(3)
    tests.append(case(f"h-changed-{i}", True, bad, edges))
tests.append(case("h-large", True, *build(rng, 12000, 1)))
tests.append(case("h-large-path", True, *build(rng, 12000, 2, True)))
assert {t["expected"][0] == -1 for t in tests} == {True, False}
(here / "tests.json").write_text(json.dumps(tests, separators=(",", ":")) + "\n")
print(len(tests), "tests")
