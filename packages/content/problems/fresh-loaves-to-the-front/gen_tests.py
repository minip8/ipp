"""Regenerates tests.json deterministically from the Python reference solution, cross-checked
against plain lists that are searched from scratch at every step."""
import json, random, importlib.util, pathlib

here = pathlib.Path(__file__).parent
spec = importlib.util.spec_from_file_location("solution", here / "solution.py")
mod = importlib.util.module_from_spec(spec); spec.loader.exec_module(mod)

order = lambda loaf: (-(loaf[0] + loaf[2]), loaf[1])
seen = {"swap": 0, "full": 0, "same id": 0, "id again": 0, "empty in the middle": 0}


def brute(shelves, calls):
    racks, out, used = [[] for _ in range(shelves)], [], set()  # loaves are (shelved, id, keep)
    for name, now, *args in calls:
        is_fresh = lambda loaf: now < loaf[0] + loaf[2]
        racks = [[l for l in r if now < l[0] + 2 * l[2]] for r in racks]
        if name == "shelve":
            id, keep = args
            open_ = [i for i in range(shelves) if len(racks[i]) < 2 ** (i + 1)]
            clash = any(l[1] == id for r in racks for l in r)
            seen["full"] += not open_
            seen["same id"] += clash
            if open_ and not clash:
                racks[open_[0]].append((now, id, keep))
                seen["id again"] += id in used
                used.add(id)
            out.append(bool(open_) and not clash)
            continue
        for a, b in zip(racks, racks[1:]):
            while sum(map(is_fresh, a)) < len(a) / 2 and any(map(is_fresh, b)):
                back, forward = max(a, key=order), min(b, key=order)
                a.remove(back); b.remove(forward); a.append(forward); b.append(back)
                seen["swap"] += 1
        sold = []
        for _ in range(args[0]):
            filled = [i for i in range(shelves) if racks[i]]
            if not filled: break
            seen["empty in the middle"] += filled != list(range(filled[0], filled[0] + len(filled)))
            best = [min(racks[i], key=order) for i in filled]
            for i, l in zip(filled, best): racks[i].remove(l)
            for i, l in zip(filled, best[1:]): racks[i].append(l)
            sold.append(f"{best[0][1]}:{'fresh' if is_fresh(best[0]) else 'stale'}")
        out.append(sold)
    return out


def run(shelves, calls):
    o = mod.BreadShelves(shelves)
    return [getattr(o, name)(*args) for name, *args in calls]


def case(id, hidden, shelves, calls, explanation=None):
    assert 1 <= shelves <= 12 and len(calls) <= 10**4, id
    times = [c[1] for c in calls]
    assert times == sorted(times) and 0 <= times[0] and times[-1] <= 10**9, id
    assert all(1 <= a <= (10**4 if c[0] == "sell" else 10**9) for c in calls for a in c[2:]), id
    got = run(shelves, calls)
    if len(calls) <= 1000: assert got == brute(shelves, calls), id
    t = {"id": id, "hidden": hidden, "ctorArgs": [shelves], "calls": [{"method": name, "args": args} for name, *args in calls], "expected": got}
    if explanation: t["explanation"] = explanation
    return t


def rand(rng, n, ids, keep, gap, most, sells):
    now, calls = 0, []
    for _ in range(n):
        now += rng.randint(0, gap)
        if rng.random() < sells: calls.append(("sell", now, rng.randint(1, most)))
        else: calls.append(("shelve", now, rng.randint(1, ids), rng.randint(1, keep)))
    return calls


rng = random.Random(58)
for _ in range(2500):
    r = rng.randint(1, 4)
    calls = rand(rng, rng.randint(1, 50), rng.choice([6, 40]), rng.choice([4, 15, 40]), rng.randint(0, 2), rng.choice([1, 3, 8]), rng.choice([0.1, 0.3]))
    assert run(r, calls) == brute(r, calls), (r, calls)
    # A delivery in which most loaves of one shelf keep only for a short time, then sales while those go.
    weak = rng.randint(1, 3)
    fill = [("shelve", 0, i + 1, rng.randint(1, 4) if (i + 2).bit_length() - 1 == weak and rng.random() < 0.9 else rng.randint(3, 40)) for i in range(rng.randint(5, 30))]
    calls = fill + [(c[0], c[1] + 4, *c[2:]) for c in rand(rng, rng.randint(3, 15), 60, 20, 3, 3, 0.7)]
    assert run(r, calls) == brute(r, calls), (r, calls)
assert min(seen.values()) >= 200, seen

tests = [
    case("s1", False, 2, [("shelve", 0, 11, 10), ("shelve", 0, 12, 8), ("shelve", 5, 13, 20), ("shelve", 6, 14, 5), ("shelve", 6, 11, 9), ("sell", 12, 2), ("shelve", 16, 12, 3), ("sell", 17, 5)],
         "The example. At time 17 one of the two loaves on shelf 1 is fresh, which is not fewer than half."),
    case("s2", False, 1, [("shelve", 3, 8, 4), ("shelve", 3, 5, 4), ("shelve", 4, 6, 9), ("sell", 7, 1), ("shelve", 11, 8, 1), ("sell", 11, 3), ("sell", 11, 1)],
         "There is no room for loaf 6. Both loaves turn stale at exactly 7, and 5 has the smaller id. Loaf 8 is gone at exactly 11, so its id can be used again."),
    case("s3", False, 3, [("shelve", 0, 1, 4), ("shelve", 0, 2, 5), ("shelve", 0, 3, 2), ("shelve", 0, 4, 2), ("shelve", 0, 5, 2), ("shelve", 0, 6, 2), ("shelve", 0, 7, 50), ("shelve", 0, 8, 30), ("sell", 4, 1), ("shelve", 4, 9, 60), ("sell", 6, 9)],
         "At time 4 loaves 3 to 6 are gone and shelf 2 is empty. One of two loaves on shelf 1 is fresh, so nothing is swapped. Loaf 2 is sold, and 7 comes forward from shelf 3, the nearest one with a loaf. Loaf 9 goes to shelf 2. At time 6 shelf 1 holds 7 (fresh) and 1 (stale). 7 is sold, 9 moves to shelf 1 and 8 to shelf 2. Then 9 is sold, 8 moves up and is sold, and 1 is the last."),
    case("h-nothing-there", True, 5, [("sell", 0, 10**4), ("shelve", 0, 1, 1), ("sell", 2, 1)]),
    case("h-latest-times", True, 2, [("shelve", 10**9 - 1, 10**9, 10**9), ("shelve", 10**9, 10**9 - 1, 10**9), ("shelve", 10**9, 3, 1), ("sell", 10**9, 2)]),
    case("h-equal-times", True, 3, [("shelve", i, 40 - i, 30 - i) for i in range(14)] + [("shelve", 14, 99, 1), ("sell", 20, 5), ("sell", 30, 20)]),
    case("h-swaps-run-through", True, 4, [("shelve", 0, i + 1, 10 + i if i < 14 else 100 + i) for i in range(30)] + [("sell", 24, 1), ("sell", 25, 9), ("sell", 26, 3), ("sell", 26, 40)]),
    case("h-id-comes-back", True, 2, [c for i in range(12) for c in (("shelve", 5 * i, 7, 1 + i % 4), ("shelve", 5 * i, 8, 9), ("shelve", 5 * i + 2, 7, 6), ("sell", 5 * i + 3, 1))]),
]
for i, (r, a) in enumerate([(3, (60, 30, 25, 2, 3, 0.2)), (4, (200, 60, 60, 2, 4, 0.2)), (5, (400, 10**9, 150, 2, 5, 0.15)), (6, (600, 300, 300, 1, 6, 0.1)), (12, (400, 10**6, 900, 1, 3, 0.3))]):
    tests.append(case(f"h-rand-{i}", True, r, rand(rng, *a)))

# Nearly full shelves: a sale moves a loaf on every one of them.
ids = rng.sample(range(1, 10**4), 1690)
calls = [("shelve", i // 50, id, rng.choice([rng.randint(20, 60), rng.randint(60, 900)])) for i, id in enumerate(ids[:1250])]
for i, id in enumerate(ids[1250:]):
    calls += [("sell", 30 + i, rng.randint(1, 2)), ("shelve", 30 + i, id, rng.randint(1, 900))]
tests.append(case("h-large", True, 10, calls + [("sell", 480, 10**4)]))
(here / "tests.json").write_text(json.dumps(tests, separators=(",", ":")) + "\n")
print(len(tests), "tests", seen)
for t in tests[:3]: print(t["expected"])
