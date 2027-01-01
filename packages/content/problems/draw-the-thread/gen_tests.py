"""Regenerates tests.json deterministically from the Python reference solution, cross-checked
against a version that finds the place and the columns of each line from the post's ancestors."""
import json, random, importlib.util, pathlib

here = pathlib.Path(__file__).parent
spec = importlib.util.spec_from_file_location("solution", here / "solution.py")
mod = importlib.util.module_from_spec(spec); spec.loader.exec_module(mod)

def brute(posts, authors):
    by_id = {p[0]: p for p in posts}
    def path(p):
        out = [p]
        while out[0][1] in by_id: out.insert(0, by_id[out[0][1]])
        return out
    def is_last(p): return not any(q[1] == p[1] and (q[2], q[0]) > (p[2], p[0]) for q in posts)
    rows = []
    for p, name in zip(posts, authors):
        way = path(p)
        cols = ["    " if is_last(q) else "|   " for q in way[1:-1]]
        if len(way) > 1: cols.append("'-- " if is_last(p) else "|-- ")
        rows.append(([(q[2], q[0]) for q in way], "".join(cols) + name))
    return [line for _, line in sorted(rows)]


def case(id, hidden, posts, authors, explanation=None):
    got = mod.Solution().drawThread([list(p) for p in posts], list(authors))
    assert len(got) == len(posts)
    if len(posts) <= 300: assert got == brute(posts, authors), id
    t = {"id": id, "hidden": hidden, "ctorArgs": [], "calls": [{"method": "drawThread", "args": [posts, authors]}], "expected": [got]}
    if explanation: t["explanation"] = explanation
    return t


NAMES = ["ana", "ben", "cleo", "dev", "eli", "fay", "gus", "hana", "ivo", "jo"]


def rand(rng, n, top_ids, times, p_root, p_missing, back=None, names=NAMES):
    """Each post replies to one of the `back` posts made before it (any of them if None)."""
    ids = rng.sample(range(1, top_ids + 1), n + 5)
    gone, ids = ids[:5], ids[5:]
    posts, depth = [], {}
    for i in range(n):
        parent, x = 0, rng.random()
        if x < p_missing: parent = rng.choice(gone)
        elif i and x > p_missing + p_root:
            parent = ids[rng.randint(max(0, i - back) if back else 0, i - 1)]
            if depth[parent] >= 200: parent = 0
        depth[ids[i]] = depth.get(parent, -1) + 1
        posts.append([ids[i], parent, rng.randint(0, times)])
    rng.shuffle(posts)
    return posts, [rng.choice(names) for _ in posts]


rng = random.Random(17)
chain = [[i, i - 1, 500 - i] for i in range(1, 102)]
rng.shuffle(chain)
tests = [
    case("s1", False, [[7, 3, 40], [3, 0, 10], [9, 7, 45], [4, 3, 50], [5, 4, 60], [8, 2, 30]], ["ben", "ana", "cleo", "dev", "ana", "eli"],
         "ben and dev both reply to ana's post 3, ben first. cleo's line has a bar in the first column because dev's reply still follows below. eli's parent is missing, so the post is at the top level, after post 3 by time."),
    case("s2", False, [[20, 10, 5], [12, 10, 5], [10, 0, 8], [31, 20, 1]], ["fay", "gus", "hana", "ivo"],
         "Posts 12 and 20 have the same time, so the smaller id comes first. All replies have earlier times than hana's post but are still drawn below it."),
    case("s3", False, [[2, 0, 9], [1, 0, 3], [3, 6, 5], [4, 3, 6]], ["jo", "jo", "ana", "ben"],
         "Three posts are at the top level, ordered by time: 1, then 3 (post 6 is missing) with its reply, then 2. Posts at the top level get no connector."),
    case("h-single", True, [[10**9, 0, 0]], ["abcdefghij"]),
    case("h-single-missing", True, [[5, 10**9, 7]], ["x"]),
    case("h-all-missing", True, [[i, 100 + i % 3, 50 - i] for i in range(1, 12)], (NAMES * 2)[:11]),
    case("h-star", True, [[1, 0, 9]] + [[i, 1, i * 7 % 10] for i in range(2, 40)], [NAMES[i % 10] for i in range(39)]),
    case("h-chain", True, chain, [NAMES[p[0] % 10] for p in chain]),
    case("h-bars", True, [[1, 0, 0], [2, 1, 1], [3, 2, 2], [4, 3, 3], [5, 4, 4], [6, 4, 5], [7, 3, 6], [8, 2, 7], [9, 1, 8], [10, 9, 9], [11, 10, 10]], ["a", "b", "c", "d", "e", "f", "g", "h", "i", "j", "k"]),
]
for i, a in enumerate([(12, 30, 5, 0.2, 0.1), (40, 100, 10, 0.1, 0.1), (150, 10**9, 10**9, 0.05, 0.05), (200, 300, 3, 0, 0.02, 4), (300, 1000, 50, 0.3, 0.2)]):
    tests.append(case(f"h-rand-{i}", True, *rand(rng, *a)))
tests.append(case("h-deep", True, *rand(rng, 140, 999, 99, 0, 0, 2, ["a", "b"])))
tests.append(case("h-large", True, *rand(rng, 3000, 9999, 9999, 0.5, 0.05, None, ["ana", "ben", "dev", "jo"])))
(here / "tests.json").write_text(json.dumps(tests, separators=(",", ":")) + "\n")
print(len(tests), "tests")
