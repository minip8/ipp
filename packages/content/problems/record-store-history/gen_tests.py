"""Regenerates tests.json deterministically from the Python reference solution, cross-checked
against a store that lives through every second and keeps a full copy of each."""
import json, random, importlib.util, pathlib

here = pathlib.Path(__file__).parent
spec = importlib.util.spec_from_file_location("solution", here / "solution.py")
mod = importlib.util.module_from_spec(spec); spec.loader.exec_module(mod)


def brute(ops):
    now, copies, out = {}, [{}], []  # (key, field) -> [value, seconds left or None]
    calls = {op[1]: op for op in ops}
    for second in range(1, ops[-1][1] + 1):
        for slot in list(now):
            if now[slot][1] is not None:
                now[slot][1] -= 1
                if now[slot][1] == 0: del now[slot]
        if second in calls:
            name, _, key, *rest = calls[second]
            held = now.get((key, rest[0]), [None])[0]
            if name == "set": now[key, rest[0]] = [rest[1], rest[2] or None]; out.append(None)
            elif name == "replace":
                out.append(held == rest[1])
                if held == rest[1]: now[key, rest[0]] = [rest[2], rest[3] or None]
            elif name == "remove": out.append(now.pop((key, rest[0]), None) is not None)
            elif name == "get": out.append(held or "")
            elif name == "scan": out.append([f"{f}={v[0]}" for (k, f), v in sorted(now.items()) if k == key and f[:len(rest[0])] == rest[0]])
        copies.append({slot: v[0] for slot, v in now.items()})
        if second in calls and name == "getAt": out.append(copies[rest[1]].get((key, rest[0]), ""))
    return out


def case(id, hidden, ops, explanation=None):
    o = mod.RecordStore()
    got = [getattr(o, op[0])(*op[1:]) for op in ops]
    assert all(a[1] < b[1] for a, b in zip(ops, ops[1:])), id
    if ops[-1][1] <= 3000: assert got == brute(ops), id
    t = {"id": id, "hidden": hidden, "ctorArgs": [], "calls": [{"method": op[0], "args": list(op[1:])} for op in ops], "expected": got}
    if explanation: t["explanation"] = explanation
    return t


def words(rng, n, letters, longest):
    return sorted({"".join(rng.choice(letters) for _ in range(rng.randint(1, longest))) for _ in range(n)})


def rand(rng, n, keys, fields, values, gap, ttl, weights):
    t, ops = 0, []
    for _ in range(n):
        t += rng.randint(1, gap)
        name = rng.choices(["set", "replace", "remove", "get", "scan", "getAt"], weights)[0]
        key, field, life = rng.choice(keys), rng.choice(fields), rng.choice([0, rng.randint(1, ttl), rng.randint(1, ttl)])
        ops.append((name, t, key) + {
            "set": (field, rng.choice(values), life),
            "replace": (field, rng.choice(values), rng.choice(values), life),
            "remove": (field,), "get": (field,),
            "scan": (field[:rng.randint(0, 2)],),
            "getAt": (field, rng.randint(0, t)),
        }[name])
    return ops


rng = random.Random(45)
tests = [
    case("s1", False, [("set", 1, "cat", "name", "milo", 0), ("set", 2, "cat", "nap", "sofa", 10), ("set", 3, "cat", "age", "four", 0), ("scan", 4, "cat", "na"),
                       ("replace", 5, "cat", "age", "five", "six", 0), ("replace", 6, "cat", "age", "four", "five", 0), ("get", 11, "cat", "nap"), ("get", 12, "cat", "nap"),
                       ("remove", 13, "cat", "nap"), ("getAt", 14, "cat", "nap", 11), ("getAt", 15, "cat", "age", 5)],
         "\"nap\" is there from 2 until just before 12, so it is gone at 12 and there is nothing to remove at 13. At time 5 the age was still \"four\"."),
    case("s2", False, [("set", 1, "door", "code", "red", 0), ("set", 5, "door", "code", "blue", 3), ("get", 7, "door", "code"), ("get", 8, "door", "code"),
                       ("replace", 9, "door", "code", "blue", "green", 0), ("getAt", 10, "door", "code", 4), ("getAt", 11, "door", "code", 5), ("getAt", 12, "door", "code", 8), ("getAt", 13, "door", "code", 0)],
         "\"blue\" replaced \"red\" at 5 and expired at 8; \"red\" does not come back. At time 0 nothing had been set."),
    case("s3", False, [("set", 2, "bus", "stop", "park", 4), ("set", 4, "bus", "stop", "pier", 0), ("set", 5, "bus", "seats", "many", 0), ("set", 6, "tram", "stop", "mall", 0), ("get", 9, "bus", "stop"),
                       ("scan", 10, "bus", "s"), ("remove", 11, "bus", "stop"), ("scan", 12, "bus", ""), ("remove", 13, "bus", "stop"), ("scan", 14, "ship", ""), ("getAt", 15, "bus", "stop", 11), ("getAt", 16, "bus", "stop", 10)],
         "The value set at 4 has no expiry, whatever the one before it had. At time 11 the field had just been removed."),
    case("h-empty", True, [("get", 1, "a", "b"), ("scan", 2, "a", ""), ("remove", 3, "a", "b"), ("replace", 4, "a", "b", "c", "d", 0), ("getAt", 5, "a", "b", 5), ("scan", 6, "a", "")]),
    case("h-replace-restarts-life", True, [("set", 1, "k", "f", "v", 5), ("replace", 4, "k", "f", "v", "v", 5), ("get", 8, "k", "f"), ("get", 9, "k", "f"), ("set", 10, "k", "f", "w", 9), ("replace", 11, "k", "f", "w", "x", 0), ("get", 50, "k", "f"),
                                           ("replace", 51, "k", "f", "x", "y", 1), ("get", 52, "k", "f"), ("getAt", 53, "k", "f", 51)]),
    case("h-prefix-edges", True, [(("set", i + 1, "k", f, f[::-1], 0)) for i, f in enumerate(["ab", "b", "a", "abc", "ac", "zz", "abz", "aa", "z"])] + [("scan", 20 + i, "k", p) for i, p in enumerate(["ab", "a", "abc", "abcd", "z", "", "y", "zzz"])]),
    case("h-far", True, [("set", 1, "k", "f", "v", 10**9), ("set", 2, "k", "g", "w", 10**9 - 2), ("scan", 10**9 - 1, "k", ""), ("set", 10**9, "k", "h", "x", 10**9)]),
]
tests.append(case("h-far-end", True, [("set", 5, "k", "f", "v", 10**9), ("set", 999999000, "k", "g", "w", 10**9), ("scan", 999999999, "k", ""), ("getAt", 10**9, "k", "f", 10**9)]))
few, vals = words(rng, 4, "ab", 2), ["x", "y"]
for i, a in enumerate([
    (40, ["k"], ["a", "ab"], vals, 2, 6, [3, 2, 1, 2, 2, 3]),
    (200, ["k", "l"], few, vals, 3, 20, [3, 2, 1, 2, 2, 3]),
    (500, ["k", "l", "kl"], words(rng, 12, "abc", 3), ["x", "y", "z"], 4, 60, [3, 2, 1, 2, 2, 3]),
    (600, ["k"], words(rng, 30, "abcd", 4), vals, 5, 200, [4, 1, 1, 1, 1, 2]),
]):
    tests.append(case(f"h-rand-{i}", True, rand(rng, *a)))
abc = "abcdefghijklmnopqrstuvwxyz"
tests.append(case("h-large-history", True, rand(rng, 1500, ["log"], ["line"], words(rng, 50, abc, 8), 10**5, 10**5, [5, 1, 1, 1, 0, 5])))
tests.append(case("h-large", True, rand(rng, 1800, words(rng, 5, abc, 6), words(rng, 60, "abcdef", 5), words(rng, 50, abc, 8), 10**5, 10**8, [8, 2, 2, 2, 1, 5])))
for _ in range(1000):  # small random cases, only checked
    case("check", True, rand(rng, rng.randint(1, 30), ["k", "l"][:rng.randint(1, 2)], ["a", "ab", "b"], vals, 3, 12, [3, 2, 1, 2, 2, 3]))
(here / "tests.json").write_text(json.dumps(tests, separators=(",", ":")) + "\n")
print(len(tests), "tests")
