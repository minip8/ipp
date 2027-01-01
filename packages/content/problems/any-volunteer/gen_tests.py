"""Regenerates tests.json deterministically from the Python reference solution, cross-checked
against a plain list that is searched and copied."""
import json, random, importlib.util, pathlib

here = pathlib.Path(__file__).parent
spec = importlib.util.spec_from_file_location("solution", here / "solution.py")
mod = importlib.util.module_from_spec(spec); spec.loader.exec_module(mod)


def take(row, i):
    badge, end = row[i], row.pop()
    if i < len(row): row[i] = end
    return badge


def brute(n, calls):
    row, out = list(range(n)), []
    for name, arg in calls:
        if name == "raiseHand":
            out.append(arg not in row)
            if out[-1]: row.append(arg)
        elif name == "lowerHand":
            out.append(arg in row)
            if out[-1]: take(row, row.index(arg))
        elif name == "pick": out.append(row[arg])
        else:
            copy = row[:]
            out.append([take(copy, d) for d in arg])
    return out


def case(id, hidden, n, calls, explanation=None):
    o = mod.Volunteers(n)
    got = [getattr(o, name)(list(arg) if isinstance(arg, list) else arg) for name, arg in calls]
    assert got == brute(n, calls), id
    t = {"id": id, "hidden": hidden, "ctorArgs": [n], "calls": [{"method": name, "args": [arg]} for name, arg in calls], "expected": got}
    if explanation: t["explanation"] = explanation
    return t


def rand(rng, n, count, values, most, weights):
    """`values`: badges are drawn below it; `most`: draws in one pickSeveral."""
    up, calls = set(range(n)), []
    for _ in range(count):
        name = rng.choices(["raiseHand", "lowerHand", "pick", "pickSeveral"], weights)[0]
        if name == "raiseHand": arg = rng.randrange(values); up.add(arg)
        elif name == "lowerHand": arg = rng.randrange(values); up.discard(arg)
        elif not up: continue
        elif name == "pick": arg = rng.randrange(len(up))
        else: arg = [rng.randrange(len(up) - i) for i in range(rng.randint(1, min(most, len(up))))]
        calls.append((name, arg))
    return calls


R, L, P, S = "raiseHand", "lowerHand", "pick", "pickSeveral"
rng = random.Random(21)
tests = [
    case("s1", False, 4, [(R, 9), (R, 2), (L, 1), (P, 1), (S, [0, 0, 1]), (P, 0)],
         "Badge 9 takes the place that badge 1 leaves. The three picks change nothing for the last call."),
    case("s2", False, 0, [(L, 5), (R, 5), (P, 0), (L, 5), (L, 5), (R, 5), (R, 8), (P, 1)],
         "Badge 5 is alone in place 0, so nobody moves when it leaves. After that its hand is down until it is raised again."),
    case("s3", False, 3, [(L, 0), (L, 2), (P, 0), (R, 0), (S, [1, 0]), (S, [0, 0])],
         "Badge 2 moves to place 0 and is taken out from there, which moves badge 1 to place 0. With badge 0 back in place 1, both orders of the two people can be picked."),
    case("h-last-place", True, 5, [(L, 4), (L, 4), (L, 3), (P, 2), (R, 4), (P, 3), (L, 4), (S, [2, 1, 0]), (L, 2), (L, 1), (L, 0), (L, 0), (R, 1), (P, 0)]),
    case("h-moved-then-lowered", True, 6, [(L, 0), (L, 5), (L, 4), (L, 3), (P, 0), (P, 1), (R, 5), (R, 0), (S, [0, 0, 0, 0]), (L, 1), (P, 0), (P, 1), (P, 2)]),
    case("h-everyone", True, 8, [(S, [0] * 8), (S, [7, 6, 5, 4, 3, 2, 1, 0]), (S, [3, 3, 3, 3, 3, 2, 1, 0])] + [(P, i) for i in range(8)]),
    case("h-after-picks-lower", True, 6, [(S, [2, 2]), (L, 5), (P, 5 - 1), (S, [0, 4 - 1]), (L, 2), (P, 2), (L, 0), (P, 0), (R, 10**9), (P, 3)]),
]
for i, a in enumerate([(0, 40, 4, 3, [3, 3, 2, 2]), (5, 200, 12, 6, [3, 3, 2, 2]), (30, 500, 60, 30, [3, 3, 2, 1]), (200, 600, 10**9, 5, [3, 1, 3, 2]), (300, 600, 300, 8, [1, 4, 2, 2])]):
    tests.append(case(f"h-rand-{i}", True, a[0], rand(rng, *a)))
tests.append(case("h-large", True, 10**5, rand(rng, 10**5, 1100, 10**5, 6, [1, 6, 2, 3])))
calls = []
for i in range(450): calls += [(S, [rng.randrange(10**5 - i - j) for j in range(3)]), (L, 99999 - i)]
tests.append(case("h-large-from-the-back", True, 10**5, calls))
(here / "tests.json").write_text(json.dumps(tests, separators=(",", ":")) + "\n")
print(len(tests), "tests")
