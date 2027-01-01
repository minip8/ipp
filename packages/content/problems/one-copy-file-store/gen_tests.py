"""Regenerates tests.json deterministically from the Python reference solution, cross-checked
against a store that keeps every file in full and a set of the contents with a known checksum."""
import json, random, importlib.util, pathlib

here = pathlib.Path(__file__).parent
spec = importlib.util.spec_from_file_location("solution", here / "solution.py")
mod = importlib.util.module_from_spec(spec); spec.loader.exec_module(mod)

def brute(ops):
    disk, known, out = {}, set(), []
    for op, *args in ops:
        if op == "read": out.append(disk.get(args[0], ""))
        elif op == "copies": out.append(len(set(disk.values())))
        elif op == "remove": out.append(disk.pop(args[0], None) is not None)
        else:
            path, data = args
            disk.pop(path, None)
            known &= set(disk.values())
            same = {d for d in disk.values() if len(d) == len(data)}
            out.append(len(same - known) + 1 if same else 0)
            if same: known |= same | {data}
            disk[path] = data
        known &= set(disk.values())
    return out


def case(id, hidden, ops, explanation=None, check=True):
    o = mod.FileStore()
    got = [getattr(o, op)(*args) for op, *args in ops]
    if check: assert got == brute(ops), (id, ops, got, brute(ops))
    t = {"id": id, "hidden": hidden, "ctorArgs": [], "calls": [{"method": op, "args": args} for op, *args in ops], "expected": got}
    if explanation: t["explanation"] = explanation
    return t


W, R, D, C = (lambda p, d: ("write", p, d)), (lambda p: ("read", p)), (lambda p: ("remove", p)), ("copies",)

def rand(rng, n, paths, contents):
    ops = []
    for _ in range(n):
        p = f"/f{rng.randrange(paths)}"
        ops.append(rng.choice([W(p, rng.choice(contents)), W(p, rng.choice(contents)), R(p), D(p), C]))
    return ops


rng = random.Random(228)
mixed = ["Aa", "BB", "AaAa", "AaBB", "BBAa", "BBBB", "x", "y", "xyz", "abcd", "dcba"]
for _ in range(3000): case("check", True, rand(rng, rng.randint(1, 15), rng.randint(1, 4), mixed))

ck = mod.FileStore()._checksum
assert ck("Aa") == ck("BB") == 2112 and ck("AaBB") == ck("BBAa")
pairs = ["".join(rng.choice(["Aa", "BB"]) for _ in range(6)) for _ in range(40)]
assert len({ck(p) for p in pairs}) == 1 and len(set(pairs)) > 10
words = ["".join(rng.choice("abc") for _ in range(rng.randint(1, 5))) for _ in range(60)]

many = [W(f"/m{i}", f"{i * 7919 % 3000:05d}") for i in range(1100)]
many += [x for i in range(0, 1100, 3) for x in (D(f"/m{i}"), C)]
long_a = "ab" * 10000
tests = [
    case("s1", False, [W("/a", "rain"), W("/b", "snow"), W("/c", "rain"), C, W("/a", "hail"), C, D("/c"), C, R("/c")],
         "After /a is overwritten, /c still has rain, so there are three copies. Removing /c leaves no path with rain."),
    case("s2", False, [W("/x", "Aa"), W("/y", "BB"), C, R("/x"), R("/y")],
         "Both contents have the checksum 2112, but they are different and both are kept."),
    case("s3", False, [W("/log", "one"), W("/log", "one"), W("/log", "two"), C, W("/old", "two"), D("/log"), D("/log"), R("/old")],
         "Each write to /log removes the only file first, so the store is empty and nothing is computed. The write to /old computes the checksums of both the new data and the copy. The second remove finds no file."),
    case("h-missing", True, [R("/a"), D("/a"), C]),
    case("h-path-is-not-data", True, [W("same", "same"), W("path", "same"), R("same"), D("same"), R("path"), R("same"), C]),
    case("h-rewrite-shared", True, [W("/a", "data"), W("/b", "data"), W("/a", "data"), C, D("/b"), C, W("/c", "data"), C]),
    case("h-checksum-forgotten", True, [W("/a", "one"), W("/b", "two"), D("/a"), D("/b"), W("/c", "one"), W("/d", "one"), W("/e", "two"), C]),
    case("h-checksum-stays-known", True, [W("/a", "one"), W("/b", "two"), D("/a"), W("/c", "six"), D("/b"), W("/d", "ten"), C]),
    case("h-lengths-apart", True, [W("/a", "a"), W("/b", "aa"), W("/c", "aaa"), W("/d", "aaaa"), C, W("/e", "aa"), C]),
    case("h-overwrite-other-length", True, [W("/a", "long text"), W("/b", "long text"), W("/a", "x"), R("/a"), R("/b"), C, W("/b", "y"), C]),
    case("h-collisions", True, [W(f"/p{i}", p) for i, p in enumerate(pairs)] + [C] + [R(f"/p{i}") for i in range(40)] + [x for i in range(0, 40, 2) for x in (D(f"/p{i}"), C)] + [R(f"/p{i}") for i in range(40)]),
    case("h-rand-collisions", True, rand(rng, 200, 8, mixed)),
    case("h-rand-words", True, rand(rng, 300, 25, words)),
    case("h-rand-many-paths", True, rand(rng, 500, 200, words)),
    case("h-long", True, [W("/a", long_a), W("/b", long_a[:-1] + "c"), W("/c", long_a), C, D("/a"), C, D("/c"), C]),
    case("h-large-one-length", True, many, check=False),
]
assert tests[-1]["expected"] == [0, 2] + [1] * 1098 + [x for i in range(367) for x in (True, 1099 - i)]
(here / "tests.json").write_text(json.dumps(tests, separators=(",", ":")) + "\n")
print(len(tests), "tests")
