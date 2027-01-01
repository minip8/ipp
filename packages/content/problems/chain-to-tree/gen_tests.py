"""Regenerates tests.json deterministically from the Python reference solution, cross-checked
against picking middles from a copy of the list, and against the rules of the statement."""
import json, random, importlib.util, pathlib

here = pathlib.Path(__file__).parent
spec = importlib.util.spec_from_file_location("solution", here / "solution.py")
mod = importlib.util.module_from_spec(spec); spec.loader.exec_module(mod)

def brute(order):
    left, right = [-1] * len(order), [-1] * len(order)
    todo = [order]
    while todo:
        part = todo.pop()
        if not part: continue
        cut = next(i for i in range(len(part)) if i - (len(part) - 1 - i) in (0, 1))
        a, b = part[:cut], part[cut + 1:]
        for side, half in ((left, a), (right, b)):
            if half: side[part[cut]] = half[len(half) // 2]
        todo += [a, b]
    return [left, right]


def obeys_rules(order, left, right):
    children = [c for c in left + right if c >= 0]
    roots = set(range(len(order))) - set(children)
    assert len(roots) == 1 and len(set(children)) == len(children)
    seen = []

    def size(r):
        if r < 0: return 0
        a = size(left[r]); seen.append(r); b = size(right[r])
        assert a - b in (0, 1)
        return a + b + 1

    assert size(roots.pop()) == len(order) and seen == order


def case(id, hidden, order, explanation=None):
    nxt = [-1] * len(order)
    for a, b in zip(order, order[1:]): nxt[a] = b
    head = order[0] if order else -1
    got = mod.Solution().build(list(nxt), head)
    assert got == brute(order), id
    if order: obeys_rules(order, *got)
    t = {"id": id, "hidden": hidden, "ctorArgs": [], "calls": [{"method": "build", "args": [nxt, head]}], "expected": [got]}
    if explanation: t["explanation"] = explanation
    return t


def shuffled(rng, n):
    order = list(range(n)); rng.shuffle(order)
    return order


rng = random.Random(5)
for n in range(1, 130): case("check", True, shuffled(rng, n))
tests = [
    case("s1", False, [1, 0, 3, 2], "The list is 1, 0, 3, 2. The root 3 has two records before it and one after it. Of the records 1 and 0, the one that comes later is on top, so that the extra record is on the left."),
    case("s2", False, [0, 1, 2, 3, 4, 5, 6], "Seven records fill three levels: 3 on top, then 1 and 5, then 0, 2, 4 and 6."),
    case("s3", False, [4, 2, 0, 1, 3], "The list is 4, 2, 0, 1, 3. The root 0 has two records on each side. Each pair has its later record on top: 2 above 4, and 3 above 1."),
    case("h-none", True, []),
    case("h-one", True, [0]),
    case("h-two", True, [1, 0]),
    case("h-two-in-order", True, [0, 1]),
    case("h-three", True, [2, 0, 1]),
    case("h-six", True, [5, 4, 3, 2, 1, 0]),
    case("h-backwards", True, list(range(63, -1, -1))),
    case("h-full", True, shuffled(rng, 255)),
    case("h-full-minus-one", True, shuffled(rng, 254)),
    case("h-rand-0", True, shuffled(rng, 11)),
    case("h-rand-1", True, shuffled(rng, 100)),
    case("h-rand-2", True, shuffled(rng, 777)),
    case("h-large", True, shuffled(rng, 11000)),
]
(here / "tests.json").write_text(json.dumps(tests, separators=(",", ":")) + "\n")
print(len(tests), "tests")
