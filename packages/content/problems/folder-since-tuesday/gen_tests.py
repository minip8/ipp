"""Regenerates tests.json deterministically from the Python reference solution, cross-checked
against a pairwise search of the two lists."""
import json, random, re, importlib.util, pathlib

here = pathlib.Path(__file__).parent
spec = importlib.util.spec_from_file_location("solution", here / "solution.py")
mod = importlib.util.module_from_spec(spec); spec.loader.exec_module(mod)


def brute(before, after):
    marked = [(p, "-") for p, _ in before if all(p != q for q, _ in after)]
    marked += [(p, "+") for p, _ in after if all(p != q for q, _ in before)]
    marked += [(p, "~") for p, h in before for q, g in after if p == q and h != g]
    marked.sort(key=lambda m: [ord(c) for c in m[0]])
    return [mark + " " + path for path, mark in marked]


def case(id, hidden, before, after, explanation=None):
    before, after = [list(f) for f in before], [list(f) for f in after]
    for files in (before, after):
        assert len(files) <= 10**4 and len({p for p, _ in files}) == len(files)
        for p, h in files: assert re.fullmatch(r"[A-Za-z0-9._/-]{1,40}", p) and re.fullmatch("[0-9a-f]{1,16}", h), p
    got = mod.Solution().changes([list(f) for f in before], [list(f) for f in after])
    if len(before) + len(after) <= 700: assert got == brute(before, after), id
    t = {"id": id, "hidden": hidden, "ctorArgs": [], "calls": [{"method": "changes", "args": [before, after]}], "expected": [got]}
    if explanation: t["explanation"] = explanation
    return t


def path(rng, letters, longest):
    return "".join(rng.choice(letters) for _ in range(rng.randint(1, longest)))


def rand(rng, n, letters, longest, hashes, gone, edited, added):
    """Starts from about `n` files; the last three are shares of them."""
    code = lambda: format(rng.randrange(hashes), "x")
    old = {path(rng, letters, longest): code() for _ in range(n)}
    new = {p: code() if rng.random() < edited else h for p, h in old.items() if rng.random() >= gone}
    for _ in range(int(added * n)): new.setdefault(path(rng, letters, longest), code())
    return [rng.sample(sorted(d.items()), len(d)) for d in (old, new)]


rng = random.Random(150)
for _ in range(1500):
    case("check", True, *rand(rng, rng.randint(0, 12), "aB./-_0", 3, 3, 0.3, 0.4, 0.4))

same = [["warmups/scales.txt", "aa10"], ["readme", "5"], ["warmups/hum.txt", "aa10"]]
tests = [
    case("s1", False, [["tenor/ave.pdf", "c41"], ["bass/ave.pdf", "9e0"], ["order.txt", "77a"]],
         [["order.txt", "b02"], ["tenor/ave.pdf", "c41"], ["alto/ave.pdf", "9e0"]],
         "The bass file is gone and the alto file is new, although their contents are the same. The contents of order.txt changed."),
    case("s2", False, [["solo", "1f"], ["solo/part-2", "3c"]], [["solo/part-1", "3c"], ["solo", "1e"], ["solo/part-2", "3c"], ["Solo", "1f"]],
         "Capitals come before small letters, and solo comes before the longer solo/part-1. The file solo/part-2 is the same in both."),
    case("s3", False, same, same[::-1], "The same three files in another order: nothing changed."),
    case("h-both-empty", True, [], []),
    case("h-from-empty", True, [], [["b", "1"], ["a", "1"], ["c", "0"]]),
    case("h-to-empty", True, [["b", "1"], ["a", "1"], ["c", "0"]], []),
    case("h-order-of-signs", True, [["a/b", "1"], ["a.b", "1"], ["a_b", "1"], ["ab", "1"]], [["a-b", "1"], ["aB", "1"], ["a0b", "1"], ["a.b", "2"], ["a", "1"]]),
    case("h-hashes-swapped", True, [["x", "1"], ["y", "2"], ["z", "3"]], [["x", "2"], ["y", "1"], ["z", "3"]]),
    case("h-similar-hashes", True, [["x", "0"], ["y", "1"], ["z", "1e1"]], [["x", "00"], ["y", "01"], ["z", "10"]]),
    case("h-prefixes", True, [["a", "1"], ["aaa", "1"], ["aaaaa", "1"]], [["aaaa", "1"], ["aa", "1"], ["aaa", "2"]]),
    case("h-no-overlap", True, [["p/1", "a"], ["p/3", "b"], ["p/5", "c"]], [["p/4", "b"], ["p/2", "a"], ["p/6", "c"], ["p/0", "d"]]),
]
letters = "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789._-/"
tests += [
    case("h-rand-0", True, *rand(rng, 30, "ab/", 4, 4, 0.3, 0.5, 0.4)),
    case("h-rand-1", True, *rand(rng, 300, "aB-./_0", 5, 16, 0.2, 0.3, 0.3)),
    case("h-rand-long", True, *rand(rng, 150, letters, 40, 2**64, 0.2, 0.3, 0.3)),
    case("h-large", True, *rand(rng, 3800, letters, 9, 4096, 0.1, 0.2, 0.1)),
]
(here / "tests.json").write_text(json.dumps(tests, separators=(",", ":")) + "\n")
print(len(tests), "tests")
print([(t["id"], t["expected"][0][:9], len(t["expected"][0])) for t in tests])
