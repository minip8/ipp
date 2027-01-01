"""Regenerates tests.json deterministically from the Python reference solution, cross-checked
against counting contacts again from the full list of messages for every question."""
import json, random, importlib.util, pathlib

here = pathlib.Path(__file__).parent
spec = importlib.util.spec_from_file_location("solution", here / "solution.py")
mod = importlib.util.module_from_spec(spec); spec.loader.exec_module(mod)

def brute(calls):
    pairs, out = [], []
    for name, *args in calls:
        if name == "send":
            pairs += [(args[0], r) for r in args[1]]
            out.append(None)
            continue
        circle = lambda u: len({a if b == u else b for a, b in pairs if u in (a, b)})
        users = sorted({u for p in pairs for u in p}, key=lambda u: (-circle(u), u))
        out.append(users[:args[0]] if name == "top" else users[0] if users else -1)
    return out


def case(id, hidden, calls, explanation=None):
    o = mod.ChatStats()
    got = [getattr(o, name)(*args) for name, *args in calls]
    if len(calls) <= 200: assert got == brute(calls), id
    t = {"id": id, "hidden": hidden, "ctorArgs": [], "calls": [{"method": n, "args": a} for n, *a in calls], "expected": got}
    if explanation: t["explanation"] = explanation
    return t


def S(a, *b): return ("send", a, list(b))


W = ("widest",)
def T(k): return ("top", k)


def rand(rng, n, users, most, asks, k):
    calls = []
    for _ in range(n):
        if rng.random() < asks:
            calls.append(W if rng.random() < 0.3 else T(rng.randint(1, k)))
        else:
            a, *b = rng.sample(users, rng.randint(1, most) + 1)
            calls.append(S(a, *b))
    return calls + [W, T(k)]


rng = random.Random(346)
tests = [
    case("s1", False, [S(4, 7, 2), S(7, 4), W, S(9, 7), T(3), S(9, 2, 5), W, T(10)],
         "After the last message 9 has three contacts, 2, 4 and 7 have two each, and 5 has one. Only five users have a contact, so top(10) lists five."),
    case("s2", False, [W, T(2), S(30, 10), W, S(30, 10), S(20, 10), W, T(2)],
         "Before any message there is nobody to return. At first 10 and 30 have one contact each and 10 is the smaller number. Then 10 has two contacts without having sent anything."),
    case("s3", False, [S(1, 5, 6, 7), S(8, 5, 6, 7), T(2), S(8, 1), W, T(3)],
         "1 and 8 have three contacts each until they write to each other, and then four. The receivers 5, 6 and 7 do not know each other."),
    case("h-many-messages-few-people", True, [S(1, 2)] * 6 + [S(2, 1)] * 5 + [S(3, 4), S(3, 5), W, T(5)]),
    case("h-tie-takes-lead", True, [S(9, 1, 2, 3), W, S(5, 1, 2), W, S(5, 3), W, T(2), S(9, 5), W, S(9, 4), W]),
    case("h-only-receives", True, [S(i, 50) for i in range(40, 60) if i != 50] + [W, T(1), T(4)]),
    case("h-big-and-zero", True, [S(10**9, 0), W, T(5), S(0, 7), W, S(10**9, 3, 999999999), W, T(100)]),
    case("h-group-message", True, [S(77, *(u for u in range(101) if u != 77)), W, T(100), S(0, 1), T(3), S(1, 2), T(4)]),
    case("h-slow-climb", True, [c for i in range(30) for c in (S(100 - i % 3, 200 + i), W, T(3))]),
]
for i, (n, u, most, asks, k) in enumerate([(30, 5, 2, 0.4, 6), (80, 12, 3, 0.4, 5), (150, 30, 4, 0.4, 10), (190, 60, 8, 0.3, 30), (190, 15, 1, 0.5, 15)]):
    users = rng.sample(range(10**9 if i % 2 else 100), u)
    tests.append(case(f"h-rand-{i}", True, rand(rng, n, users, most, asks, k)))
# Many users first, then a question after every message: sorting them all each time is too slow.
users = list(range(9000))
rng.shuffle(users)
calls = [S(users[i], *(users[(i + 90 * j + j) % 9000] for j in range(1, 101))) for i in range(0, 9000, 90)]
for _ in range(1050):
    a, *b = rng.sample(users, 4)
    calls += [S(a, *b), T(rng.randint(1, 4)) if rng.random() < 0.9 else W]
tests.append(case("h-large", True, calls))
(here / "tests.json").write_text(json.dumps(tests, separators=(",", ":")) + "\n")
print(len(tests), "tests")
