"""Regenerates tests.json deterministically from the Python reference solution, cross-checked
against a cache that keeps the full list of uses of every entry and scans all of them."""
import json, random, importlib.util, pathlib

here = pathlib.Path(__file__).parent
spec = importlib.util.spec_from_file_location("solution", here / "solution.py")
mod = importlib.util.module_from_spec(spec); spec.loader.exec_module(mod)

def brute(capacity, ops):
    rule, cache, out = "lru", [], []  # cache: [key, value, [times of use]] in order of adding
    for now, (name, *args) in enumerate(ops):
        if name == "setRule":
            rule = args[0]; out.append(None); continue
        hit = next((e for e in cache if e[0] == args[0]), None)
        if name == "get":
            if hit: hit[2].append(now)
            out.append(hit[1] if hit else -1)
            continue
        evicted = -1
        if hit:
            hit[1] = args[1]; hit[2].append(now)
        else:
            if len(cache) == capacity:
                pool = cache
                if rule == "fifo": pool = cache[:1]
                if rule == "lfu":
                    fewest = min(len(e[2]) for e in cache)
                    pool = [e for e in cache if len(e[2]) == fewest]
                victim = min(pool, key=lambda e: e[2][-1])
                evicted = victim[0]; cache.remove(victim)
            cache.append([args[0], args[1], [now]])
        out.append(evicted)
    return out


def case(id, hidden, capacity, ops, explanation=None):
    o = mod.RuleCache(capacity)
    got = [getattr(o, name)(*args) for name, *args in ops]
    if len(ops) <= 1500: assert got == brute(capacity, ops), id
    t = {"id": id, "hidden": hidden, "ctorArgs": [capacity], "calls": [{"method": name, "args": args} for name, *args in ops], "expected": got}
    if explanation: t["explanation"] = explanation
    return t


def rand(rng, n, keys, gets, switch, rules=("lru", "lfu", "fifo")):
    ops, switches = [], 0
    for _ in range(n):
        key = min(rng.randrange(keys), rng.randrange(keys))  # some keys are more popular
        if switches < 100 and rng.random() < switch: ops.append(("setRule", rng.choice(rules))); switches += 1
        elif rng.random() < gets: ops.append(("get", key))
        else: ops.append(("put", key, rng.randint(0, 999)))
    return ops


P, G, R = "put", "get", "setRule"
rng = random.Random(21)
tests = [
    case("s1", False, 2, [(P, 1, 10), (P, 2, 20), (G, 1), (P, 3, 30), (G, 1), (R, "fifo"), (P, 4, 40), (R, "lfu"), (G, 3), (G, 3), (G, 4), (P, 5, 50)],
         "First key 2 has gone unused the longest. Under fifo, key 1 goes although it was just used, because it was added before key 3. Under lfu, key 4 has two uses and key 3 has three."),
    case("s2", False, 2, [(P, 7, 1), (G, 7), (G, 7), (P, 8, 2), (G, 8), (R, "lfu"), (P, 9, 3), (G, 7), (G, 8)],
         "Key 7 has three uses and key 8 has two, all from before the change of rule, so key 8 is evicted."),
    case("s3", False, 2, [(P, 1, 5), (P, 2, 6), (P, 1, 7), (P, 3, 8), (G, 1), (P, 2, 9), (G, 3)],
         "The rule is never changed. The second put of key 1 replaces its value and is a use, so key 2 is evicted for key 3, and later key 3 for key 2."),
    case("h-capacity-one", True, 1, [(G, 0), (P, 0, 0), (G, 0), (P, 0, 1), (R, "lfu"), (P, 5, 2), (R, "fifo"), (P, 6, 3), (G, 5), (G, 6)]),
    case("h-fifo-replace", True, 3, [(R, "fifo"), (P, 1, 1), (P, 2, 2), (P, 3, 3), (P, 1, 4), (G, 1), (G, 2), (P, 4, 5), (G, 1), (P, 1, 6), (P, 5, 7)]),
    case("h-lfu-ties", True, 3, [(R, "lfu"), (P, 3, 1), (P, 2, 2), (P, 1, 3), (G, 3), (G, 2), (G, 1), (G, 3), (G, 2), (G, 1), (G, 2), (G, 3), (G, 1), (P, 9, 1), (P, 8, 1), (P, 7, 1)]),
    case("h-lfu-restart", True, 2, [(R, "lfu"), (P, 1, 1), (G, 1), (G, 1), (P, 2, 2), (G, 2), (G, 2), (G, 2), (P, 3, 3), (G, 3), (P, 1, 4), (P, 4, 5), (G, 2), (G, 1)]),
    case("h-unused-history", True, 3, [(P, 1, 1), (P, 2, 2), (P, 3, 3), (R, "fifo"), (G, 1), (G, 1), (G, 2), (R, "lru"), (P, 4, 4), (R, "lfu"), (P, 5, 5), (R, "fifo"), (P, 6, 6), (R, "lru"), (P, 7, 7)]),
    case("h-same-rule-again", True, 2, [(P, 1, 1), (P, 2, 2), (G, 1), (R, "lru"), (P, 3, 3), (R, "lru"), (P, 4, 4), (G, 3), (R, "fifo"), (R, "lfu"), (R, "fifo"), (P, 5, 5)]),
    case("h-miss-is-no-use", True, 2, [(R, "lfu"), (G, 2), (G, 2), (P, 1, 10**9), (G, 1), (P, 2, 0), (P, 10**9, 7), (G, 2), (G, 10**9)]),
]
for i, (cap, *a) in enumerate([(3, 60, 6, 0.4, 0.1), (5, 200, 12, 0.5, 0.1), (20, 400, 50, 0.5, 0.05), (40, 500, 70, 0.5, 0.05), (10, 300, 15, 0.7, 0.1)]):
    tests.append(case(f"h-rand-{i}", True, cap, rand(rng, *a)))
tests.append(case("h-lfu-only", True, 30, [(R, "lfu")] + rand(rng, 400, 60, 0.6, 0)))
big = [(P, k, 1) for k in range(1500)]
for i, rule in enumerate(("lfu", "fifo", "lru")):
    big += [(R, rule)]
    for k in range(1500 + 500 * i, 2000 + 500 * i):
        big.append((P, k, 2))
        if k % 4 == 0: big.append((G, rng.randrange(k)))
tests.append(case("h-large", True, 1500, big))
(here / "tests.json").write_text(json.dumps(tests, separators=(",", ":")) + "\n")
print(len(tests), "tests")
