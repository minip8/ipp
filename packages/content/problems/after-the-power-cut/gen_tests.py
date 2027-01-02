"""Writes tests.json for after-the-power-cut. The expected values come from a plain dictionary, which is what a
store that loses nothing must look like. Run: python3 gen_tests.py"""
import json
import os
import random


def case(cid, calls, explanation=None):
    data, puts, expected = {}, 0, []
    for m, a in calls:
        out = None
        if m == "put":
            key, value = a
            assert 1 <= len(key) <= 50 and 1 <= len(value) <= 1000 and (key + value).isascii()
            data[key] = value
            puts += 1
        elif m == "erase":
            assert 1 <= len(a[0]) <= 50
            data.pop(a[0], None)
        elif m == "putMany":
            count, keys, size = a
            assert 1 <= keys and len(str(count)) <= size <= 1000
            for i in range(count):
                data[f"k{i % keys}"] = str(i).ljust(size, ".")
            puts += count
        elif m == "get":
            out = data.get(a[0], "")
        elif m == "diskStaysSmall":
            out = True
        elif m == "powerCutEverywhere":
            assert puts <= 200
            out = 0
        expected.append(out)
    assert puts <= 30000
    t = {
        "id": cid,
        "hidden": explanation is None,
        "ctorArgs": [],
        "calls": [{"method": m, "args": a} for m, a in calls],
        "expected": expected,
    }
    if explanation:
        t["explanation"] = explanation
    return t


def put(k, v):
    return ("put", [k, v])


def erase(k):
    return ("erase", [k])


def get(*keys):
    return [("get", [k]) for k in keys]


CUT, SMALL, EVERYWHERE = ("powerCut", []), ("diskStaysSmall", []), ("powerCutEverywhere", [])


def mixed(seed, n, keys, longest):
    rng = random.Random(seed)
    out = []
    for _ in range(n):
        k = f"key {rng.randrange(keys)}"
        r = rng.random()
        if r < 0.7:
            out.append(put(k, rng.choice("abc:\n 0") * rng.randint(1, longest)))
        elif r < 0.92:
            out.append(erase(k))
        else:
            out.append(CUT)
    return out + [CUT] + get(*(f"key {i}" for i in range(keys)))


tests = [
    case("s1-comes-back", [put("tea", "3"), put("milk", "1"), put("tea", "2"), CUT, *get("tea", "milk", "jam")],
         "Every put had returned before the power cut, so the last value of each key is still there. There is no key jam."),
    case("s2-erased", [put("tea", "3"), put("milk", "1"), erase("tea"), erase("jam"), CUT, *get("tea", "milk")],
         "The erased key does not come back."),
    case("s3-everywhere", [put("tea", "3"), put("milk", "1"), put("tea", "25"), EVERYWHERE],
         "Wherever the power fails, tea has the value from before or after the interrupted call, and milk is right. No point is wrong."),
    case("nothing", [CUT, *get("a"), CUT, EVERYWHERE, SMALL]),
    case("one-put", [put("a", "b"), EVERYWHERE, CUT, *get("a")]),
    case("any-character", [put("a b", "1\n2"), put("a", "b 1"), put("\n", " "), put("a\n", "\x00,:"), put(" ", "a b\n"), CUT,
                           *get("a b", "a", "\n", "a\n", " ", "b"), EVERYWHERE]),
    case("erase-and-again", [put("a", "1"), erase("a"), put("b", "2"), put("a", "3"), erase("b"), erase("b"), CUT,
                             *get("a", "b"), erase("a"), CUT, *get("a"), put("a", "4"), CUT, *get("a"), EVERYWHERE]),
    case("many-cuts", [c for i in range(12) for c in (put(f"k{i % 5}", str(i) * 9), CUT)] + get("k0", "k1", "k4") + [EVERYWHERE]),
    case("stays-small-one-key", [("putMany", [3000, 1, 100]), SMALL, CUT, SMALL, *get("k0")]),
    case("compacts-everywhere", [put("first", "x" * 50), ("putMany", [30, 3, 250]), erase("k1"), CUT, *get("first", "k0", "k1"), SMALL, EVERYWHERE]),
    case("long-values-everywhere", [("putMany", [14, 2, 1000]), put("end", "1"), SMALL, EVERYWHERE]),
    case("erased-for-good", [("putMany", [200, 100, 30]), *(erase(f"k{i}") for i in range(99)), SMALL, CUT, *get("k0", "k98", "k99"), SMALL]),
    case("random-everywhere", mixed(4, 60, 6, 160) + [SMALL, EVERYWHERE]),
    case("random", mixed(9, 900, 40, 60) + [SMALL]),
    case("large", [("putMany", [30000, 6000, 12]), SMALL, CUT, *get("k0", "k5999", "k6000", "k77"), SMALL]),
]

with open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "tests.json"), "w") as f:
    f.write("[\n" + ",\n".join(json.dumps(t) for t in tests) + "\n]\n")
print(len(tests), "tests")
