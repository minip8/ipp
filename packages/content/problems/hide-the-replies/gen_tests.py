"""Regenerates tests.json deterministically from the Python reference solution, cross-checked
against hiding replies round by round until nothing changes."""
import json, random, importlib.util, pathlib

here = pathlib.Path(__file__).parent
spec = importlib.util.spec_from_file_location("solution", here / "solution.py")
mod = importlib.util.module_from_spec(spec); spec.loader.exec_module(mod)

def brute(parent, visible, index):
    out = visible[:]
    out[index] = 0
    for _ in parent:
        for i, p in enumerate(parent):
            if p != -1 and not out[p]: out[i] = 0
    return out


def case(id, hidden, parent, visible, index, explanation=None):
    got = mod.Solution().hide(parent[:], visible[:], index)
    if len(parent) <= 500: assert got == brute(parent, visible, index), id
    t = {"id": id, "hidden": hidden, "ctorArgs": [], "calls": [{"method": "hide", "args": [parent, visible, index]}], "expected": [got]}
    if explanation: t["explanation"] = explanation
    return t


def rand(rng, n, back, tops, gone):
    """A shuffled forest: each comment replies to one of the `back` before it; `gone` are hidden first."""
    name = list(range(n)); rng.shuffle(name)
    parent, visible = [-1] * n, [1] * n
    for i in range(1, n):
        if rng.random() >= tops: parent[name[i]] = name[rng.randint(max(0, i - back), i - 1)]
    for _ in range(gone): visible = brute(parent, visible, rng.randrange(n))
    return name, parent, visible


rng = random.Random(21)
tests = [
    case("s1", False, [4, -1, 4, 0, 1, 1, 3], [1, 1, 1, 1, 1, 1, 0], 0, "Comment 3 replies to 0 and is hidden with it; 6 was hidden already. Comments 1, 2, 4 and 5 are not below 0."),
    case("s2", False, [-1, 0, -1, 2], [1, 1, 1, 1], 2, "Comments 0 and 2 both reply to the article. Only 3 is a reply to 2."),
    case("s3", False, [1, 2, -1], [0, 0, 1], 1, "Comment 1 was hidden already, and so was its reply 0. Comment 2 stays."),
    case("h-one", True, [-1], [1], 0),
    case("h-all", True, [1, 2, 3, -1], [1, 1, 1, 1], 3),
    case("h-leaf-last", True, [-1, 0, 1, 2], [1, 1, 1, 1], 3),
    case("h-siblings", True, [3, 3, 3, -1, 2, 2], [1, 1, 1, 1, 1, 1], 2),
    case("h-hidden-elsewhere", True, [5, 0, 1, 5, 3, -1, 4], [0, 0, 0, 1, 1, 1, 1], 4),
]
for i, (n, back, tops, gone) in enumerate([(6, 6, .3, 0), (12, 4, .1, 2), (60, 60, .05, 3), (300, 5, .01, 1), (500, 500, .02, 10)]):
    name, parent, visible = rand(rng, n, back, tops, gone)
    tests.append(case(f"h-rand-{i}", True, parent, visible, name[n // 4]))
name, parent, visible = rand(rng, 12000, 1, 0, 0)
tests.append(case("h-chain", True, parent, visible, name[1500]))
name, parent, visible = rand(rng, 4000, 4000, .01, 0)
tests.append(case("h-bushy", True, parent, visible, name[3]))
for _ in range(2000):  # many small shapes, checked here but not stored
    n = rng.randint(1, 9)
    name, parent, visible = rand(rng, n, rng.randint(1, n), rng.random() / 2, rng.randint(0, 2))
    case("check", True, parent, visible, rng.randrange(n))
(here / "tests.json").write_text(json.dumps(tests, separators=(",", ":")) + "\n")
print(len(tests), "tests")
