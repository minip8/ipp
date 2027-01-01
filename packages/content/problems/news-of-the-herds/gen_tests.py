"""Regenerates tests.json deterministically from the Python reference solution, cross-checked
against a scan over every move ever made."""
import json, random, importlib.util, pathlib

here = pathlib.Path(__file__).parent
spec = importlib.util.spec_from_file_location("solution", here / "solution.py")
mod = importlib.util.module_from_spec(spec); spec.loader.exec_module(mod)

def brute(calls):
    moves, since, out = [], {}, []  # since: (person, herd) -> moves with a smaller number are not news
    for name, *a in calls:
        if name == "move":
            moves.append(a); out.append(None)
        elif name == "follow":
            since[tuple(a)] = len(moves)
            out.append([sum(m[j] for m in moves if m[0] == a[1]) for j in (1, 2)])
        else:
            out.append([list(m) for i, m in enumerate(moves) if since.get((a[0], m[0]), len(moves)) <= i])
            for key in since:
                if key[0] == a[0]: since[key] = len(moves)
    return out


def case(id, hidden, calls, explanation=None):
    assert len(calls) <= 10**5
    for name, *a in calls:
        if name == "move": assert 0 <= a[0] <= 10**9 and max(abs(a[1]), abs(a[2])) <= 1000
        else: assert all(0 <= v <= 10**9 for v in a)
    o = mod.HerdNews()
    got = [getattr(o, name)(*a) for name, *a in calls]
    assert sum(len(g) for g, c in zip(got, calls) if c[0] == "news") <= 10**5
    if len(calls) <= 1500: assert got == brute(calls), id
    t = {"id": id, "hidden": hidden, "ctorArgs": [], "calls": [{"method": c[0], "args": list(c[1:])} for c in calls], "expected": got}
    if explanation: t["explanation"] = explanation
    return t


def rand(rng, n, people, herds, weights, step):
    calls = []
    for name in rng.choices(["move", "follow", "news"], weights, k=n):
        if name == "move": calls.append((name, rng.randrange(herds), rng.randint(-step, step), rng.randint(-step, step)))
        elif name == "follow": calls.append((name, rng.randrange(people), rng.randrange(herds)))
        else: calls.append((name, rng.randrange(people)))
    return calls


rng = random.Random(25)
M, F, N = "move", "follow", "news"
tests = [
    case("s1", False, [(M, 4, 10, 0), (F, 1, 4), (M, 4, 0, 5), (F, 2, 4), (F, 1, 9), (M, 9, -3, 1), (M, 4, 2, 2), (N, 1), (N, 2), (N, 1), (M, 9, 1, 1), (F, 1, 9), (N, 1)],
         "Person 1 sees the three moves made after following, in the order they happened. Person 2 came after the move (0, 5) and has it only in the position. The last move of herd 9 is part of the position person 1 got by following again."),
    case("s2", False, [(F, 7, 1), (F, 7, 2), (M, 2, 1, 1), (M, 1, 5, 5), (M, 2, -1, -1), (N, 7), (M, 3, 9, 9), (N, 7)],
         "The moves of herds 1 and 2 come back in the order they were made. Nobody follows herd 3."),
    case("s3", False, [(M, 5, 1, 2), (N, 8), (F, 8, 5), (M, 5, 3, 4), (F, 8, 6), (N, 8), (F, 3, 5)],
         "Person 8 follows nothing at first, so there is no news. Following herd 6 does not touch the unread move of herd 5."),
    case("h-again-with-unread", True, [(F, 1, 1), (F, 1, 2), (M, 1, 1, 0), (M, 2, 2, 0), (M, 1, 3, 0), (F, 1, 1), (N, 1), (M, 1, 4, 0), (N, 1), (N, 1)]),
    case("h-again-up-to-date", True, [(F, 1, 1), (F, 1, 1), (F, 1, 1), (M, 1, 1, 1), (N, 1), (F, 1, 1), (M, 1, 2, 2), (N, 1), (N, 1)]),
    case("h-zero-move", True, [(F, 0, 0), (M, 0, 0, 0), (M, 0, 0, 0), (N, 0), (F, 0, 0)]),
    case("h-same-numbers", True, [(F, 5, 5), (F, 6, 5), (M, 5, 7, 7), (M, 5, 7, 7), (N, 5), (N, 6), (M, 6, 1, 1), (N, 6), (N, 5)]),
    case("h-far", True, [(F, 10**9, 10**9)] + [(M, 10**9, 1000, -1000)] * 60 + [(N, 10**9), (F, 0, 10**9)]),
]
for i, a in enumerate([(60, 2, 2, (3, 1, 1), 5), (150, 3, 4, (4, 2, 2), 9), (300, 8, 5, (3, 2, 2), 1000), (400, 5, 60, (5, 5, 1), 50), (400, 60, 3, (1, 2, 4), 50)]):
    tests.append(case(f"h-rand-{i}", True, rand(rng, *a)))
many = [(F, p, 3) for p in range(450)]
for i in range(450):
    many.append((M, 3, i % 7, -(i % 5)))
    if i % 90 == 89: many.append((N, i))
tests.append(case("h-many-followers", True, many + [(N, 0)]))
wide = [(F, 1, h) for h in range(450)]
for i in range(300): wide += [(M, rng.randrange(500), i, 1), (N, 1)]
tests.append(case("h-many-herds", True, wide))
(here / "tests.json").write_text(json.dumps(tests, separators=(",", ":")) + "\n")
print(len(tests), "tests")
