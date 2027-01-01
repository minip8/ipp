"""Regenerates tests.json deterministically from the Python reference solution, cross-checked
against one plain list that is searched from the front."""
import json, random, importlib.util, pathlib

here = pathlib.Path(__file__).parent
spec = importlib.util.spec_from_file_location("solution", here / "solution.py")
mod = importlib.util.module_from_spec(spec); spec.loader.exec_module(mod)

def brute(ops):
    line, out = [], []
    for name, *args in ops:
        if name == "join":
            fits = all(g[0] != args[0] for g in line)
            if fits: line.append(tuple(args))
            out.append(fits)
        else:
            hit = next((g for g in line if (g[0] == args[0] if name == "leave" else g[1] <= args[0])), None)
            if hit: line.remove(hit)
            out.append(bool(hit) if name == "leave" else hit[0] if hit else -1)
    return out


def run(ops):
    o = mod.WalkInList()
    return [getattr(o, name)(*args) for name, *args in ops]


def case(id, hidden, ops, explanation=None):
    got = run(ops)
    assert got == brute(ops), id
    t = {"id": id, "hidden": hidden, "ctorArgs": [], "calls": [{"method": name, "args": args} for name, *args in ops], "expected": got}
    if explanation: t["explanation"] = explanation
    return t


def rand(rng, n, ids, sizes, weights):
    ops = []
    for name in rng.choices(["join", "leave", "seat"], weights, k=n):
        if name == "join": ops.append([name, rng.randrange(ids), rng.randint(1, sizes)])
        elif name == "leave": ops.append([name, rng.randrange(ids)])
        else: ops.append([name, rng.randint(1, sizes)])
    return ops


rng = random.Random(337)
for _ in range(3000):
    ops = rand(rng, 25, 6, 4, [5, 2, 3])
    assert run(ops) == brute(ops), ops

J, L, S = "join", "leave", "seat"
n = 2000
leavers = list(range(n)); rng.shuffle(leavers)
tests = [
    case("s1", False, [[J, 31, 5], [J, 12, 2], [J, 44, 3], [S, 4], [L, 31], [L, 31], [S, 6], [S, 6]],
         "Group 31 has five people and does not fit at the table of four, so group 12 goes before it. It then gives up, which leaves group 44 for the table of six."),
    case("s2", False, [[J, 1, 2], [J, 2, 4], [J, 1, 3], [L, 1], [J, 1, 2], [S, 4], [S, 4]],
         "The second join of group 1 is refused because it is still waiting. After leaving and joining again it stands behind group 2."),
    case("s3", False, [[S, 20], [J, 7, 3], [S, 2], [S, 3], [L, 7], [J, 7, 1], [S, 1]],
         "A table of two is too small for group 7, a table of three is exactly right. Once seated it is no longer waiting, so it cannot leave, but it can join again."),
    case("h-none-waiting", True, [[L, 0], [S, 1], [L, 10**9], [S, 20]]),
    case("h-earliest-not-best-fit", True, [[J, 5, 1], [J, 6, 8], [J, 7, 8], [J, 8, 2], [S, 8], [S, 8], [S, 2], [S, 8], [S, 8]]),
    case("h-rejoin-same-size", True, [[J, 1, 2], [J, 2, 2], [J, 3, 2], [L, 1], [J, 1, 2], [S, 2], [L, 3], [J, 3, 2], [S, 2], [S, 2], [S, 2]]),
    case("h-rejoin-other-size", True, [[J, 1, 2], [J, 2, 6], [L, 1], [J, 1, 7], [S, 5], [S, 7], [S, 6], [S, 7]]),
    case("h-refused-join-keeps-size", True, [[J, 9, 9], [J, 9, 1], [S, 8], [S, 9], [S, 9]]),
    case("h-leave-middle", True, [[J, i, 4] for i in range(9)] + [[L, i] for i in (4, 0, 8, 3)] + [[S, 4]] * 6),
    case("h-largest", True, [[J, 10**9, 20], [J, 0, 20], [S, 19], [S, 20], [L, 10**9], [S, 20]]),
]
for i, a in enumerate([(60, 8, 3, [5, 2, 3]), (300, 40, 20, [5, 2, 2]), (600, 600, 20, [5, 2, 3]), (800, 30, 6, [4, 4, 2])]):
    tests.append(case(f"h-rand-{i}", True, rand(rng, *a)))
tests.append(case("h-large-leavers", True, [[J, i, i % 20 + 1] for i in range(n)] + [[L, i] for i in leavers[:n - 50]] + [[S, 20]] * 51))
tests.append(case("h-large-one-size", True, [[J, i, 20] for i in range(1500)] + [[S, 19], [S, 20]] * 750))
(here / "tests.json").write_text(json.dumps(tests, separators=(",", ":")) + "\n")
print(len(tests), "tests")
