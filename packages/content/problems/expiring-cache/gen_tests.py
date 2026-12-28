"""Regenerates tests.json deterministically from the Python reference solution, cross-checked
against a plain list of entries that is scanned on every call."""
import json, random, importlib.util, pathlib

here = pathlib.Path(__file__).parent
spec = importlib.util.spec_from_file_location("solution", here / "solution.py")
mod = importlib.util.module_from_spec(spec); spec.loader.exec_module(mod)


class Model:
    def __init__(self, capacity):
        self.capacity, self.log = capacity, []  # (key, value, start, end) in order of writing

    def live(self, time):
        return [e for e in self.log if e[2] <= time < e[3]]

    def set(self, time, key, value, ttl):
        others, evicted = self.live(time), -1
        if any(e[0] == key for e in others): others = [e for e in others if e[0] != key]
        elif len(others) == self.capacity: evicted = others.pop(0)[0]
        self.log = others + [(key, value, time, time + ttl)]
        return evicted

    def get(self, time, key):
        return next((e[1] for e in self.live(time) if e[0] == key), -1)

    def size(self, time):
        return len(self.live(time))


def run(cls, capacity, ops):
    o = cls(capacity)
    return [getattr(o, m)(*a) for m, *a in ops]


def case(id, hidden, capacity, ops, explanation=None):
    got = run(mod.ExpiringCache, capacity, ops)
    if len(ops) <= 1500: assert got == run(Model, capacity, ops), id
    t = {"id": id, "hidden": hidden, "ctorArgs": [capacity], "calls": [{"method": m, "args": a} for m, *a in ops], "expected": got}
    if explanation: t["explanation"] = explanation
    return t


S, G, Z = "set", "get", "size"


def rand(rng, n, keys, gap, ttl, sets=0.5):
    t, ops = 0, []
    for _ in range(n):
        t += rng.randint(0, gap)
        x = rng.random()
        if x < sets: ops.append([S, t, rng.randrange(keys), rng.randint(0, 99), rng.randint(1, ttl)])
        elif x < 0.9: ops.append([G, t, rng.randrange(keys)])
        else: ops.append([Z, t])
    return ops


rng = random.Random(163)
tests = [
    case("s1", False, 2, [[S, 0, 1, 10, 100], [S, 1, 2, 20, 5], [G, 5, 2], [G, 6, 2], [S, 7, 3, 30, 50], [S, 8, 1, 11, 100], [S, 9, 4, 40, 50], [Z, 9]],
         "Key 2 is gone at time 6, so key 3 fits. At time 9 keys 3 and 1 are live, and key 3 was set longer ago."),
    case("s2", False, 1, [[S, 0, 5, 1, 3], [S, 2, 5, 2, 10], [G, 3, 5], [G, 11, 5], [G, 12, 5], [Z, 12]],
         "The second set gives key 5 a new lifetime, from 2 until 12, and does not evict anything."),
    case("s3", False, 2, [[S, 0, 1, 7, 50], [S, 1, 2, 8, 20], [G, 2, 1], [S, 3, 3, 9, 50], [G, 3, 1], [G, 3, 2]],
         "Reading key 1 does not make it recent. It was set longest ago and is evicted, although key 2 would expire sooner."),
    case("h-shorter-life", True, 2, [[S, 0, 1, 1, 100], [S, 1, 1, 2, 2], [G, 2, 1], [G, 3, 1], [Z, 3], [S, 4, 1, 3, 500], [G, 100, 1], [Z, 101], [G, 503, 1], [G, 504, 1]]),
    case("h-same-expiry-again", True, 2, [[S, 0, 1, 1, 10], [S, 4, 1, 2, 6], [Z, 9], [Z, 10], [S, 10, 1, 3, 5], [S, 10, 2, 4, 5], [Z, 14], [Z, 15]]),
    case("h-evicted-then-back", True, 1, [[S, 0, 1, 1, 10], [S, 1, 2, 2, 10], [S, 2, 1, 3, 100], [G, 10, 1], [G, 11, 1], [Z, 11], [S, 11, 2, 5, 1], [G, 11, 1]]),
    case("h-expired-front-and-back", True, 3, [[S, 0, 1, 1, 5], [S, 0, 2, 2, 50], [S, 0, 3, 3, 5], [S, 5, 4, 4, 50], [S, 5, 5, 5, 50], [S, 5, 6, 6, 50], [S, 5, 7, 7, 50], [Z, 5]]),
    case("h-same-time", True, 2, [[S, 3, k, k, 1] for k in range(5)] + [[Z, 3], [Z, 4], [S, 4, 9, 0, 1], [G, 4, 9]]),
    case("h-far", True, 1, [[S, 10**9, 10**9, 10**9, 10**9], [G, 10**9, 10**9], [S, 10**9, 0, 0, 1], [G, 10**9, 0]]),
]
for i, (cap, *a) in enumerate([(2, 40, 4, 2, 8), (3, 300, 6, 2, 25), (10, 800, 25, 1, 60), (1, 500, 3, 1, 6), (40, 1500, 80, 1, 300)]):
    tests.append(case(f"h-rand-{i}", True, cap, rand(rng, *a)))
tests.append(case("h-large", True, 900, rand(rng, 2200, 1500, 1, 4000, 0.8)))
tests.append(case("h-large-evictions", True, 500, [[S, i, i, i, 10**9 - i] for i in range(1500)] + [[Z, 10**9 - 1], [Z, 10**9]]))
(here / "tests.json").write_text(json.dumps(tests, separators=(",", ":")) + "\n")
print(len(tests), "tests")
