"""Regenerates tests.json deterministically from the Python reference solution, cross-checked
against a scan of all paths, with every filter kept as the set of files it matches."""
import json, random, re, importlib.util, pathlib

here = pathlib.Path(__file__).parent
spec = importlib.util.spec_from_file_location("solution", here / "solution.py")
mod = importlib.util.module_from_spec(spec); spec.loader.exec_module(mod)

def brute(files, calls):
    everything, sets, out = set(files), [], []
    for method, a, *rest in calls:
        if method == "find":
            prefix = a if a == "/" else a + "/"
            out.append(sorted(p for p in sets[rest[0]] if p[:len(prefix)] == prefix))
            continue
        if method == "largerThan": s = {p for p in files if files[p] > a}
        elif method == "extension": s = {p for p in files if re.search(r"[^/]\." + a + "$", p)}
        elif method == "allOf": s = everything.intersection(*(sets[i] for i in a))
        elif method == "anyOf": s = set().union(*(sets[i] for i in a))
        else: s = everything - sets[a]
        sets.append(s); out.append(len(sets) - 1)
    return out


def check(files, calls):
    """The limits of the statement that are easy to break: pieces per filter, files searched."""
    pieces, searched = [], 0
    for method, a, *_ in calls:
        if method == "find": searched += sum(p.startswith(a.rstrip("/") + "/") for p in files)
        elif method in ("allOf", "anyOf"): pieces.append(1 + sum(pieces[i] for i in a))
        else: pieces.append(1 + (pieces[a] if method == "negate" else 0))
    assert max(pieces) <= 100 and searched <= 10**5 and len(calls) <= 3000 and len(files) <= 5000 and max(map(len, files)) <= 200
    for p in files: assert not any(q.startswith(p + "/") for q in files)


def case(id, hidden, files, calls, explanation=None):
    o = mod.FileSearch(list(files), list(files.values()))
    got = [getattr(o, m)(*a) for m, *a in calls]
    assert got == brute(files, calls), id
    check(files, calls)
    t = {"id": id, "hidden": hidden, "ctorArgs": [list(files), list(files.values())],
         "calls": [{"method": m, "args": a} for m, *a in calls], "expected": got}
    if explanation: t["explanation"] = explanation
    return t


EXTS = ["log", "xml", "py", "gz"]

def disk(rng, n, width, depth, most):
    """Folder names have no dot followed by an extension, so no file can share a path with a folder."""
    files, folders = {}, {"/"}
    for _ in range(n):
        path = "".join("/" + rng.choice(["d", "v1.", "a-", "D_"]) + str(rng.randrange(width)) for _ in range(rng.randint(0, depth)))
        for i, c in enumerate(path + "/"):
            if c == "/" and i: folders.add(path[:i])
        name = rng.choice(["f%d.%s", "f%d.tar.%s", "f%d", ".f%d", "f%d.X%s"])
        k, ext = rng.randrange(10 * n), rng.choice(EXTS)
        files[path + "/" + (name % (k, ext) if name.count("%") == 2 else name % k)] = rng.randint(0, most)
    return files, sorted(folders)


def rand(rng, n, width, depth, most, calls):
    files, folders = disk(rng, n, width, depth, most)
    out, pieces = [["extension", "log"], ["largerThan", most // 2]], [1, 1]
    for _ in range(calls):
        r = rng.random()
        if r < 0.5:
            out.append(["find", rng.choice(folders) if rng.random() < 0.95 else "/d0/nowhere", rng.randrange(len(pieces))])
        elif r < 0.6: out.append(["largerThan", rng.randint(0, most)]); pieces.append(1)
        elif r < 0.7: out.append(["extension", rng.choice(EXTS)]); pieces.append(1)
        elif r < 0.8:
            i = rng.randrange(len(pieces))
            if pieces[i] < 100: out.append(["negate", i]); pieces.append(1 + pieces[i])
        else:
            ids = [rng.randrange(len(pieces)) for _ in range(rng.randint(1, 4))]
            size = 1 + sum(pieces[i] for i in ids)
            if size <= 100: out.append([rng.choice(["allOf", "anyOf"]), ids]); pieces.append(size)
    return files, out


rng = random.Random(588)
tests = [
    case("s1", False, {"/app/main.py": 120, "/app/logs/mon.log": 900, "/app/logs/tue.log": 300, "/apple.log": 5000},
         [["extension", "log"], ["largerThan", 300], ["allOf", [0, 1]], ["find", "/app", 2], ["negate", 0], ["find", "/", 3], ["find", "/app", 0]],
         "Filter 2 wants log files of more than 300 bytes, and only mon.log in /app is one. Filter 3 matches the only file that is not a log file."),
    case("s2", False, {"/v1.txt/readme": 10, "/v1.txt/.txt": 20, "/v1.txt/old.txt.gz": 30, "/v1.txt/a.b.txt": 40},
         [["extension", "txt"], ["find", "/", 0], ["extension", "gz"], ["anyOf", [0, 1]], ["find", "/v1.txt", 2]],
         "Only a.b.txt has the extension txt: readme has no dot in its own name, .txt has its only dot at the start, and old.txt.gz ends in gz."),
    case("s3", False, {"/a/x": 1, "/a-b": 2, "/a/c/y": 3}, [["largerThan", 0], ["find", "/", 0], ["find", "/a/c", 0], ["find", "/b", 0], ["find", "/a/x", 0]],
         "Every file matches. The character - comes before /, so /a-b is first. There is no folder /b, and /a/x is a file, not a folder."),
    case("h-one-file", True, {"/x": 0}, [["largerThan", 0], ["negate", 0], ["find", "/", 0], ["find", "/", 1], ["find", "/x", 1]]),
    case("h-limits", True, {"/big": 10**9, "/almost": 10**9 - 1}, [["largerThan", 10**9], ["largerThan", 10**9 - 1], ["find", "/", 0], ["find", "/", 1]]),
    case("h-extension-case", True, {"/a.LOG": 5, "/b.log": 5, "/c.log2": 5, "/dlog": 5, "/e..log": 5, "/f.log.": 5, "/..log": 5},
         [["extension", "log"], ["find", "/", 0], ["extension", "LOG"], ["find", "/", 1], ["negate", 0], ["find", "/", 2]]),
    case("h-folder-prefix", True, {"/data/a.xml": 1, "/database/b.xml": 2, "/data/data/c.xml": 3, "/x/data/d.xml": 4},
         [["extension", "xml"], ["find", "/data", 0], ["find", "/data/data", 0], ["find", "/dat", 0], ["find", "/x", 0]]),
    case("h-nested-filters", True, {f"/f{i}.{EXTS[i % 4]}": i for i in range(40)},
         [["extension", "log"], ["extension", "xml"], ["largerThan", 20], ["anyOf", [0, 1]], ["allOf", [3, 2]], ["negate", 4], ["allOf", [5, 3]],
          ["find", "/", 4], ["find", "/", 6], ["negate", 5], ["find", "/", 7], ["anyOf", [6, 7, 7]], ["find", "/", 8]]),
    case("h-single-part", True, {"/p/a.py": 3, "/p/b": 4}, [["extension", "py"], ["allOf", [0]], ["anyOf", [0]], ["find", "/p", 1], ["find", "/p", 2], ["find", "/", 0]]),
    case("h-many-nots", True, {"/a.gz": 1, "/b": 1}, [["extension", "gz"]] + [["negate", i] for i in range(99)] + [["find", "/", 99], ["find", "/", 98]]),
    case("h-deep", True, {"/d" * i + "/f.py": i for i in range(1, 98)}, [["extension", "py"], ["largerThan", 94], ["find", "/d", 1], ["find", "/d" * 97, 0], ["find", "/d" * 98, 0]]),
]
for i, a in enumerate([(8, 2, 2, 10, 30), (30, 2, 3, 50, 60), (100, 3, 3, 1000, 120), (200, 4, 4, 10**9, 150)]):
    tests.append(case(f"h-rand-{i}", True, *rand(rng, *a)))
files, folders = disk(rng, 3000, 12, 2, 10**6)
small = [f for f in folders if f.count("/") == 2]
calls = [["extension", "log"], ["largerThan", 800000], ["allOf", [0, 1]], ["negate", 0], ["allOf", [3, 1]], ["find", "/", 2]]
calls += [["find", rng.choice(small), rng.choice([2, 2, 4])] for _ in range(1200)]
tests.append(case("h-large", True, files, calls))
(here / "tests.json").write_text(json.dumps(tests, separators=(",", ":")) + "\n")
print(len(tests), "tests")
