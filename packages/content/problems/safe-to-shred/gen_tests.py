"""Writes tests.json for safe-to-shred. The expected values come from a model that remembers, for each retired page,
which walks were going on at that moment. Run: python3 gen_tests.py"""
import json
import os
import random


def case(cid, readers, calls, explanation=None):
    assert 1 <= readers <= 15
    walk = [None] * readers  # the number of each reader's present walk
    walks = 0
    kept = []  # (page, walks at that moment)
    pages, collects = set(), 0
    expected = []
    for m, *a in calls:
        out = None
        if m == "enter":
            assert walk[a[0]] is None
            walks += 1
            walk[a[0]] = walks
        elif m == "leave":
            assert walk[a[0]] is not None
            walk[a[0]] = None
        elif m in ("retire", "retireMany"):
            going_on = {w for w in walk if w is not None}
            for page in range(a[0], a[0] + (a[1] if m == "retireMany" else 1)):
                assert page not in pages
                pages.add(page)
                kept.append((page, going_on))
        elif m == "race":
            pages.update(("race", len(pages), i) for i in range(a[0]))
            collects += a[0] + 1
            out = [0, 0, 0]
        else:
            collects += a[0] if a else 1
            going_on = {w for w in walk if w is not None}
            out = [page for page, then in kept if not then & going_on]
            kept = [(page, then) for page, then in kept if then & going_on]
            if m == "collectOften":
                assert a[0] >= 1
                out = len(out)
        expected.append(out)
    assert len(pages) <= 10**5 and collects <= 10**5
    t = {
        "id": cid,
        "hidden": explanation is None,
        "ctorArgs": [readers],
        "calls": [{"method": m, "args": a} for m, *a in calls],
        "expected": expected,
    }
    if explanation:
        t["explanation"] = explanation
    return t


def E(r):
    return ("enter", r)


def L(r):
    return ("leave", r)


def R(*pages):
    return [("retire", p) for p in pages]


C = ("collect",)


def mixed(seed, n, readers, stay):
    rng = random.Random(seed)
    inside = set()
    numbers = list(range(n))
    rng.shuffle(numbers)
    out = []
    for i in range(n):
        x = rng.random()
        r = rng.randrange(readers)
        if x < 0.5:
            if r not in inside:
                inside.add(r)
                out.append(E(r))
            elif rng.random() > stay:
                inside.remove(r)
                out.append(L(r))
        elif x < 0.8:
            out += R(numbers[i])
        else:
            out.append(C)
    return out + [C] + [L(r) for r in sorted(inside)] + [C]


tests = [
    case("s1-two-readers", 2, [E(0), *R(7), C, E(1), *R(8), L(0), C, E(0), L(1), C],
         "Page 7 waits for the first walk of reader 0 only, and page 8 for both walks that were going on. The second walk of reader 0 blocks nothing."),
    case("s2-nobody-there", 2, [*R(3, 1, 2), C, C, E(1), C],
         "No reader was on a walk, so all three pages are shredded, in the order in which they were retired. After that there is nothing left."),
    case("s3-race", 3, [("race", 100)],
         "No reader ever stood on a shredded page, and in the end each of the 100 pages was shredded once."),
    case("same-reader-again", 1, [E(0), *R(5), C, L(0), E(0), C, *R(6), C, L(0), C]),
    case("always-somebody", 2, [c for i in range(40) for c in (E(i % 2), *R(i), C, *([L(1 - i % 2)] if i else []), C)]),
    case("slow-reader", 3, [*R(1), E(2), *R(2), *[c for i in range(10) for c in (E(0), *R(10 + i), L(0), E(1), C, L(1))], L(2), C]),
    case("slow-among-fast", 4, [E(0), *R(1), E(1), *R(2), E(2), *R(3), E(3), *R(4), C, L(1), C, L(0), C, L(3), C, E(0), E(1), L(2), C]),
    case("entered-after", 15, [*R(9), *(E(r) for r in range(15)), C, *R(8), C, *(L(r) for r in range(14)), C, L(14), C]),
    case("random-short-walks", 4, mixed(1, 1500, 4, 0.2)),
    case("random-long-walks", 15, mixed(2, 1500, 15, 0.9)),
    case("many-waiting", 15, [E(3), ("retireMany", 0, 90000), ("collectOften", 80000), E(4), *R(95000), L(3), ("collectOften", 10000), C, L(4), C]),
    case("one-by-one", 2, [E(0), *R(1), E(1), L(0), *R(2), E(0), L(1), *R(3), C, L(0), C]),
    case("race-one-reader", 1, [("race", 2000), ("race", 1)]),
    case("race-many", 15, [("race", 250), ("race", 250)]),
    case("race-long", 5, [("race", 1000)]),
]

with open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "tests.json"), "w") as f:
    f.write("[\n" + ",\n".join(json.dumps(t) for t in tests) + "\n]\n")
print(len(tests), "tests")
