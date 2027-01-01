"""Regenerates tests.json deterministically from the Python reference solution, cross-checked
against a model that lists everything inside each shared album."""
import json, random, importlib.util, pathlib

here = pathlib.Path(__file__).parent
spec = importlib.util.spec_from_file_location("solution", here / "solution.py")
mod = importlib.util.module_from_spec(spec); spec.loader.exec_module(mod)

def inside(children, album):
    found, todo = set(), list(children[album])
    while todo:
        a = todo.pop(); found.add(a); todo += children[a]
    return found


def brute(parent, calls):
    children = {a: {b for b, p in enumerate(parent) if p == a} for a in range(-1, len(parent))}
    shares, out = [], []
    for name, *args in calls:
        result = None
        if name == "share": shares.append(tuple(args))
        elif name == "unshare": shares = [s for s in shares if s != tuple(args)]
        elif name == "move":
            album, into = args
            result = into != album and into not in inside(children, album)
            if result:
                for c in children.values(): c.discard(album)
                children[into].add(album)
        else:
            mine = {a for p, a in shares if p == args[0]}
            hidden = set().union(*(inside(children, a) for a in mine))
            result = sorted(mine - hidden)
        out.append(result)
    return out


def case(id, hidden, parent, calls, explanation=None):
    n = len(parent)
    assert 1 <= n <= 2000 and len(calls) <= 1000, id
    for i in range(n):  # no circles
        a, steps = i, 0
        while a != -1 and steps <= n:
            assert -1 <= parent[a] < n, id
            a = parent[a]; steps += 1
        assert a == -1, id
    for name, *args in calls:
        if name == "move": assert 0 <= args[0] < n and -1 <= args[1] < n, id
        else:
            assert 1 <= len(args[0]) <= 10 and args[0].isascii() and args[0].isalpha() and args[0].islower(), id
            if name != "sources": assert 0 <= args[1] < n, id
    o = mod.PhotoAlbums(list(parent))
    got = [getattr(o, name)(*args) for name, *args in calls]
    if n <= 200: assert got == brute(parent, calls), id
    t = {"id": id, "hidden": hidden, "ctorArgs": [parent], "calls": [{"method": c[0], "args": c[1:]} for c in calls], "expected": got}
    if explanation: t["explanation"] = explanation
    return t


PEOPLE = ["mia", "noah", "ida", "omar"]

def rand(rng, n, calls, people, near):
    """near: how many albums back a parent may be, so small means deep."""
    parent = [rng.randint(max(-1, i - near), i - 1) for i in range(n)]
    label = list(range(n)); rng.shuffle(label)
    mixed = [0] * n
    for i, p in enumerate(parent): mixed[label[i]] = -1 if p == -1 else label[p]
    out = []
    for _ in range(calls):
        who, a = rng.choice(PEOPLE[:people]), rng.randrange(n)
        out.append(rng.choices([["share", who, a], ["unshare", who, a], ["move", a, rng.randint(-1, n - 1)], ["sources", who]], [5, 2, 2, 4])[0])
    return mixed, out


def deep(rng):
    """Hundreds of shared albums at the bottom of one deep nest, all inside the shared outermost one."""
    n, depth = 2000, 1550
    parent = [i - 1 for i in range(depth)] + [depth - 1] * (n - depth)
    calls = [["share", "mia", a] for a in range(depth, n)] + [["share", "mia", 0]]
    for i in range(250):
        calls.append(["sources", "mia"])
        if i % 10 == 0: calls.append(["move", rng.randrange(depth, n), depth - 1 - rng.randrange(5)])
    calls += [["move", depth - 1, 3], ["sources", "mia"], ["unshare", "mia", 0], ["sources", "mia"]]
    return parent, calls


rng = random.Random(12)
M = "mia"
tests = [
    case("s1", False, [-1, 0, 1, -1, 3, 4],
         [["share", M, 2], ["share", M, 0], ["share", M, 4], ["sources", M], ["move", 0, 5], ["sources", M], ["move", 4, 2], ["unshare", M, 4], ["sources", M]],
         "Album 2 is inside 0. After the move, 0 is inside 5 and so inside 4. Without the share of 4, album 0 is the outermost one shared with mia."),
    case("s2", False, [-1, 0, 0, 1], [["share", "ida", 0], ["share", "omar", 3], ["share", "omar", 2], ["sources", "ida"], ["sources", "omar"], ["sources", "noah"]],
         "Album 0 is shared with ida only, so it does not hide omar's albums 2 and 3. Nothing is shared with noah."),
    case("s3", False, [-1, 0, 1], [["share", M, 2], ["share", M, 0], ["sources", M], ["move", 1, -1], ["sources", M], ["move", 1, 1], ["unshare", M, 1], ["sources", M]],
         "Once album 1 is out of album 0, so is album 2 in it, and both shares count. An album cannot go into itself, and album 1 itself was never shared."),
    case("h-one-album", True, [-1], [["sources", M], ["move", 0, 0], ["move", 0, -1], ["share", M, 0], ["share", M, 0], ["sources", M], ["unshare", M, 0], ["sources", M], ["unshare", M, 0]]),
    case("h-inner-share-returns", True, [-1, 0, 1, 2], [["share", M, a] for a in (3, 2, 1, 0)] + [x for a in range(4) for x in (["sources", M], ["unshare", M, a])] + [["sources", M]]),
    case("h-far-above", True, [-1] + list(range(59)), [["share", M, 59], ["share", M, 0], ["sources", M], ["move", 30, -1], ["sources", M], ["move", 30, 58], ["move", 0, 59], ["sources", M]]),
    case("h-move-same-place", True, [-1, 0], [["share", M, 1], ["move", 1, 0], ["move", 1, 0], ["sources", M], ["move", 0, 1], ["sources", M]]),
    case("h-parents-come-later", True, [3, 0, -1, 2], [["share", M, 1], ["share", M, 3], ["sources", M], ["share", M, 2], ["sources", M], ["move", 3, 1], ["move", 1, 3], ["unshare", M, 2], ["sources", M]]),
]
for i, a in enumerate([(5, 40, 1, 5), (8, 80, 2, 3), (20, 200, 2, 20), (60, 400, 3, 3), (150, 500, 4, 4), (200, 600, 1, 2)]):
    tests.append(case(f"h-rand-{i}", True, *rand(rng, *a)))
tests.append(case("h-large", True, *rand(rng, 2000, 500, 2, 4)))
tests.append(case("h-large-chain", True, [i - 1 for i in range(2000)], [["share", M, 1999]] + [["sources", M], ["move", 1, 0]] * 300 + [["move", 0, 1999]]))
tests.append(case("h-large-deep", True, *deep(rng)))
(here / "tests.json").write_text(json.dumps(tests, separators=(",", ":")) + "\n")
print(len(tests), "tests")
