"""Regenerates tests.json deterministically from the Python reference solution, cross-checked
against one plain list. Also checks that the reference keeps its blocks balanced."""
import json, random, importlib.util, pathlib

here = pathlib.Path(__file__).parent
spec = importlib.util.spec_from_file_location("solution", here / "solution.py")
mod = importlib.util.module_from_spec(spec); spec.loader.exec_module(mod)

def brute(n, ops):
    items, out = list(range(n)), []
    for name, *a in ops:
        if name == "get": out.append(items[a[0]])
        elif name == "erase": out.append(items.pop(a[0]))
        elif name == "size": out.append(len(items))
        else: items.insert(a[0], a[1]); out.append(None)
    return out


def case(id, hidden, n, ops, explanation=None):
    o, got = mod.LongList(n), []
    for name, *a in ops:
        got.append(getattr(o, name)(*a))
        if len(ops) <= 1500:
            sizes = [len(b) for b in o.blocks]
            assert all(0 < s <= 2 * o.target for s in sizes) and all(x + y > o.target for x, y in zip(sizes, sizes[1:])), id
    assert got == brute(n, ops), id
    t = {"id": id, "hidden": hidden, "ctorArgs": [n], "calls": [{"method": name, "args": a} for name, *a in ops], "expected": got}
    if explanation: t["explanation"] = explanation
    return t


def rand(rng, n, count, weights, where=lambda rng, top: rng.randint(0, top)):
    """`weights` are those of get, insert, erase and size; `where` picks an index from 0 to top."""
    size, ops = n, []
    for _ in range(count):
        name = rng.choices(["get", "insert", "erase", "size"], weights)[0]
        if size == 0 and name in ("get", "erase"): name = "insert"
        if name == "size": ops.append((name,))
        elif name == "insert": ops.append((name, where(rng, size), rng.randint(-99, 999))); size += 1
        else: ops.append((name, where(rng, size - 1))); size -= name == "erase"
    return n, ops


front = lambda rng, top: min(top, rng.randint(0, 3))
back = lambda rng, top: max(0, top - rng.randint(0, 3))
middle = lambda rng, top: top // 2
rng = random.Random(282)
M = 10**6
tests = [
    case("s1", False, 4, [("insert", 1, 9), ("get", 2), ("erase", 0), ("insert", 4, 7), ("get", 4), ("size",)],
         "After the first insert the list is 0 9 1 2 3. Erasing index 0 gives 9 1 2 3, and index 4 is then the end."),
    case("s2", False, 0, [("size",), ("insert", 0, 5), ("insert", 0, 6), ("get", 0), ("erase", 1), ("erase", 0), ("size",)],
         "The list starts empty. 6 goes in front of 5, then both are removed."),
    case("s3", False, 6, [("erase", 2), ("erase", 2), ("get", 2), ("insert", 2, -1), ("get", 3), ("get", 1)],
         "Erasing index 2 twice removes 2 and then 3, leaving 0 1 4 5. Then -1 goes in front of 4."),
    case("h-one", True, 1, [("erase", 0), ("size",), ("insert", 0, 10**9), ("get", 0), ("insert", 1, -10**9), ("get", 1), ("get", 0)]),
    case("h-ends-of-million", True, M, [("get", M - 1), ("insert", M, 1), ("get", M), ("erase", 0), ("get", 0), ("get", M - 1), ("erase", M - 1), ("size",), ("get", M - 2)]),
    case("h-drain-and-refill", True, 300, [("erase", 0)] * 150 + [("get", 149)] + [("erase", 149 - i) for i in range(150)] + [("size",)]
         + [("insert", i // 2, i) for i in range(200)] + [("get", i) for i in range(0, 200, 7)]),
    case("h-rand-small", True, *rand(rng, 5, 200, [3, 3, 3, 1])),
    case("h-rand-mostly-erase", True, *rand(rng, 400, 450, [2, 1, 5, 0])),
    case("h-rand-grow", True, *rand(rng, 0, 450, [1, 5, 1, 0])),
    case("h-same-index", True, *rand(rng, 50, 300, [1, 6, 1, 0], middle)),
    case("h-large-front", True, *rand(rng, M - 3000, 3000, [1, 12, 2, 0], front)),
    case("h-large-back", True, *rand(rng, M - 1000, 150, [1, 4, 1, 0], back)),
    case("h-large-anywhere", True, *rand(rng, M - 1000, 1000, [1, 2, 2, 0], lambda rng, top: rng.randint(0, top // 2))),
]
(here / "tests.json").write_text(json.dumps(tests, separators=(",", ":")) + "\n")
print(len(tests), "tests")
