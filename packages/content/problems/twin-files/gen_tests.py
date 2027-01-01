"""Regenerates tests.json. Runs the Python reference solution through the harness, cross-checked on
small disks against full contents written out in memory. Also checks that hashing one block and then
whole files stays within the read limit, and that reading everything does not."""
import json, random, pathlib

here = pathlib.Path(__file__).parent
space = {}
exec((here / "solution.py").read_text() + "\n" + (here / "harness.py").read_text(), space)


def files_of(disk):
    return [(p, t, int(s), int(c)) for p, t, s, c in disk if p[-1] not in "/@" and int(s) >= 0]


def brute(disk):
    groups = {}
    for path, text, size, changed in files_of(disk):
        body = list((text * (size // max(1, len(text)) + 1))[:size])
        if changed >= 0: body[changed] = "#"
        groups.setdefault("".join(body), []).append(path)
    return sorted(sorted(g) for g in groups.values() if len(g) > 1)


def reads_when_hashing(disk):
    """Calls used by: group by size, hash the first block, then hash whole files still tied."""
    blocks = lambda size: -(-size // 1000)
    by_size, total = {}, 0
    for f in files_of(disk): by_size.setdefault(f[2], []).append(f)
    for size, fs in by_size.items():
        if len(fs) < 2: continue
        first, heads = min(size, 1000), {}
        for path, text, _, changed in fs:
            head = (text * (first // max(1, len(text)) + 1))[:first]
            if 0 <= changed < first: head = head[:changed] + "#" + head[changed + 1:]
            heads.setdefault(head, []).append(path)
        total += len(fs) + sum(len(g) * blocks(size) for g in heads.values() if len(g) > 1)
    return total


def case(id, hidden, rows, explanation=None, needs_plan=False):
    disk = [[p, t, str(s), str(c)] for p, t, s, c in rows]
    names = [r[0] for r in disk]
    assert len(set(names)) == len(names) <= 2000 and all(len(n) <= 100 for n in names), id
    folders = {"/"} | {n for n in names if n[-1] == "/"}
    assert all(n[: n.rfind("/", 0, len(n) - 1) + 1] in folders for n in names), id
    for p, t, s, c in files_of(disk): assert s <= 10**9 and c < s and (t or s == 0) and "#" not in t, (id, p)
    got = space["TwinFilesCheck"]().findTwins(disk)
    sizes = [f[2] for f in files_of(disk)]
    if sum(sizes) <= 2_000_000: assert got == brute(disk), id
    assert reads_when_hashing(disk) <= 15000, id
    if needs_plan: assert sum(-(-s // 1000) for s in sizes) > 20000, id
    t = {"id": id, "hidden": hidden, "ctorArgs": [], "calls": [{"method": "findTwins", "args": [disk]}], "expected": [got]}
    if explanation: t["explanation"] = explanation
    return t


def text(s): return (s, len(s), -1)


def rand(rng, n, dirs, sizes, texts):
    """Random tree; files take few different sizes and texts, so that many are equal or nearly so."""
    folders = ["/"]
    for i in range(dirs):
        folders.append(rng.choice([f for f in folders if len(f) < 70]) + f"d{i}/")
    rows = [(f, "", 0, -1) for f in folders[1:]]
    for i in range(n):
        path, size, roll = f"{rng.choice(folders)}f{i}", rng.choice(sizes), rng.random()
        if roll < 0.04: rows.append((path + "@", "", 0, -1))
        elif roll < 0.08: rows.append((path, "", -1, -1))
        else: rows.append((path, rng.choice(texts) if size else "", size, rng.randrange(size) if size and rng.random() < 0.3 else -1))
    rng.shuffle(rows)
    return rows


rng = random.Random(39)
folder = lambda p: (p, "", 0, -1)
tests = [
    case("s1", False, [("/notes.txt", *text("buy milk")), folder("/old/"), ("/old/list.txt", *text("buy milk")),
                       ("/old/plan.txt", *text("buy rice")), ("/old/latest@", "", 0, -1)],
         "/notes.txt and /old/list.txt both contain \"buy milk\". /old/plan.txt is different, and the link is ignored."),
    case("s2", False, [folder("/b/"), ("/b/x.log", "ab", 3000, -1), ("/a.log", "ab", 3000, -1), ("/c.log", "ab", 3000, 2999),
                       ("/locked", "ab", -1, -1), ("/d", "", 0, -1), ("/b/e", "", 0, -1)],
         "/a.log and /b/x.log are equal, and /c.log differs from them in its last character. /b/e and /d are both empty. /locked cannot be opened."),
    case("s3", False, [("/one", *text("aaa")), ("/two", *text("aaaa")), ("/three", *text("aaab"))], "No two files are equal, so there are no groups."),
    case("h-empty-disk", True, []),
    case("h-only-folders", True, [folder("/a/"), folder("/a/b/"), folder("/a/b/c/"), ("/a/b/up@", "", 0, -1)]),
    case("h-same-contents-other-pattern", True, [("/p", "ab", 2500, -1), ("/q", "abab", 2500, -1), ("/r", "aba", 2500, -1), ("/s", "ababab", 2500, 0)]),
    case("h-block-edges", True, [(f"/f{s}-{i}", "xyz", s, c) for s in (999, 1000, 1001, 2000) for i, c in enumerate((-1, s - 1, -1, 0, s - 1))]),
    case("h-path-order", True, [folder("/a/"), folder("/a-b/"), ("/a/z", *text("k")), ("/a-b/z", *text("k")), ("/a.z", *text("k")),
                                ("/Z", *text("m")), ("/a/Y", *text("m")), ("/_", *text("m"))]),
    case("h-deep", True, [folder("/" + "d/" * i) for i in range(1, 48)] + [("/" + "d/" * 47 + "f", *text("deep")), ("/f", *text("deep"))]),
    case("h-locked-copies", True, [("/a", "q", -1, -1), ("/b", "q", -1, -1), ("/c", "q", 5, -1), ("/d@", "", 0, -1), ("/e@", "", 0, -1)]),
]
for i, a in enumerate([(12, 3, [0, 1, 4], ["a", "ab"]), (60, 10, [0, 3, 1000, 1500], ["a", "abc", "aab"]),
                       (200, 40, [2, 5, 2000, 2001], ["xy", "xyxy", "yx"]), (300, 5, [1, 2, 3, 4500], ["m", "n"])]):
    tests.append(case(f"h-rand-{i}", True, rand(rng, *a)))
tests += [
    case("h-giants-of-different-sizes", True, [(f"/disk{i:03}.img", "data", 10**9 - i, -1) for i in range(200)]
         + [("/small-1", "data", 4000, -1), ("/small-2", "data", 4000, -1)], needs_plan=True),
    case("h-giants-with-different-starts", True, [(f"/tape{i:03}", "0123456789", 5 * 10**8, i) for i in range(300)], needs_plan=True),
    case("h-long-twins", True, [("/left.bin", "abcdefg", 3_500_000, -1), ("/middle.bin", "abcdefg", 3_500_000, 3_499_999),
                                ("/right.bin", "abcdefg", 3_500_000, -1)]),
    case("h-many-copies", True, [(f"/copy{i:03}", "same ", 20_000, -1 if i % 50 else 19_500) for i in range(300)]),
    case("h-many-files", True, rand(rng, 1700, 250, [0, 10, 700, 1000, 1400], ["a", "b", "ab", "ba", "aab", "abb"])),
]
(here / "tests.json").write_text(json.dumps(tests, separators=(",", ":")) + "\n")
print(len(tests), "tests")
