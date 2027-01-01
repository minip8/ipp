"""Regenerates tests.json deterministically from the Python reference solution, cross-checked
against reordering a plain list of the carriages and linking it from scratch."""
import json, random, importlib.util, pathlib

here = pathlib.Path(__file__).parent
spec = importlib.util.spec_from_file_location("solution", here / "solution.py")
mod = importlib.util.module_from_spec(spec); spec.loader.exec_module(mod)

def links(train):
    nxt, prv = [-1] * len(train), [-1] * len(train)
    for a, b in zip(train, train[1:]): nxt[a] = b; prv[b] = a
    return [nxt, prv]


def case(id, hidden, train, explanation=None):
    nxt, prv = links(train)
    head = train[0] if train else -1
    got = mod.Solution().regroup(list(nxt), list(prv), head)
    assert got == links(train[::2] + train[1::2]), id
    t = {"id": id, "hidden": hidden, "ctorArgs": [], "calls": [{"method": "regroup", "args": [nxt, prv, head]}], "expected": [got]}
    if explanation: t["explanation"] = explanation
    return t


def shuffled(rng, n):
    train = list(range(n)); rng.shuffle(train)
    return train


rng = random.Random(658)
for n in range(150): case("check", True, shuffled(rng, n))
tests = [
    case("s1", False, [3, 1, 2, 4, 0, 5], "The train 3, 1, 2, 4, 0, 5 becomes 3, 2, 0, 1, 4, 5."),
    case("s2", False, [0, 1, 2, 3, 4], "The train 0, 1, 2, 3, 4 becomes 0, 2, 4, 1, 3. Carriage 3 is now the last one."),
    case("s3", False, [1, 0], "Carriage 1 is at position 0 and carriage 0 at position 1, so nothing changes."),
    case("h-empty", True, []),
    case("h-one", True, [0]),
    case("h-three", True, [2, 0, 1]),
    case("h-four", True, [1, 3, 0, 2]),
    case("h-backwards", True, list(range(30, -1, -1))),
    case("h-in-memory-order", True, list(range(40))),
]
for i, n in enumerate([7, 8, 99, 100, 501]): tests.append(case(f"h-rand-{i}", True, shuffled(rng, n)))
tests.append(case("h-large", True, shuffled(rng, 8001)))
(here / "tests.json").write_text(json.dumps(tests, separators=(",", ":")) + "\n")
print(len(tests), "tests")
