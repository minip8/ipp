"""Regenerates tests.json deterministically from the Python reference solution, cross-checked
against looking for each name in one text made of all names."""
import json, random, importlib.util, pathlib
from bisect import bisect_right

here = pathlib.Path(__file__).parent
spec = importlib.util.spec_from_file_location("solution", here / "solution.py")
mod = importlib.util.module_from_spec(spec); spec.loader.exec_module(mod)


def brute(names):
    text, starts = " ".join(names), []
    for name in names: starts.append(starts[-1] + len(names[len(starts) - 1]) + 1 if starts else 0)
    hit = set()
    for i, name in enumerate(names):
        at = text.find(name)
        for _ in range(len(text)):
            if at < 0: break
            owner = bisect_right(starts, at) - 1
            if owner != i: hit.add(owner)
            at = text.find(name, at + 1)
    if len(names) <= 60:
        assert hit == {i for i, a in enumerate(names) if any(b in a for b in names if b != a)}
    return [names[i] for i in sorted(hit)]


def case(id, hidden, names, explanation=None):
    assert len(set(names)) == len(names) <= 10**4 and sum(map(len, names)) <= 10**5 and all(1 <= len(w) <= 30 for w in names), id
    got = mod.Solution().confusable(list(names))
    assert got == brute(names), id
    t = {"id": id, "hidden": hidden, "ctorArgs": [], "calls": [{"method": "confusable", "args": [names]}], "expected": [got]}
    if explanation: t["explanation"] = explanation
    return t


def rand(rng, n, letters, low, high):
    return list(dict.fromkeys("".join(rng.choice(letters) for _ in range(rng.randint(low, high))) for _ in range(n)))


def street(rng, parts):
    return "".join(rng.choice("bcdfghklmnprstvw") + rng.choice("aeiou") + rng.choice(["", "", "n", "r", "l"]) for _ in range(parts))


rng = random.Random(373)
tests = [
    case("s1", False, ["ashgrove", "elm", "ash", "helmsway", "grove", "groove", "washburn"],
         "\"ash\" is at the start of \"ashgrove\" and inside \"washburn\", and \"elm\" is inside \"helmsway\". No other name contains one from the list."),
    case("s2", False, ["oak", "oakoak", "ok", "koa"],
         "\"oakoak\" contains \"oak\". It also contains \"koa\" in the middle. \"ok\" is in none of the other names: they have \"ko\", which is the wrong way round, or an \"a\" between the two letters."),
    case("s3", False, ["mill", "hill", "bridge"],
         "Every name appears in itself, but that does not count."),
    case("h-one", True, ["a"]),
    case("h-single-letter", True, ["b", "ab", "ac", "cab", "c", "x"]),
    case("h-only-end", True, ["northgate", "gate", "gates", "agate"]),
    case("h-only-middle", True, ["xrosey", "rose", "ros", "sey"]),
    case("h-chain", True, ["abcde", "abcd", "abc", "ab", "a"]),
    case("h-first-letter-only", True, ["park", "parkway", "p", "q"]),
    case("h-repeats", True, ["a" * k for k in range(30, 0, -1)]),
    case("h-near-miss", True, ["abababac", "ababac", "babab", "bb", "aca", "caba"]),
    case("h-rand-two-letters", True, rand(rng, 40, "ab", 3, 9)),
    case("h-rand-three-letters", True, rand(rng, 60, "abc", 3, 8)),
    case("h-rand-more", True, rand(rng, 400, "abcde", 4, 12)),
]
for i in range(2000):  # checked against the brute force only
    case(f"check-{i}", True, rand(rng, rng.randint(1, 15), "abc"[:rng.randint(2, 3)], 1, rng.randint(2, 8)))
case("check-long", True, rand(rng, 3300, "xyz", 30, 30) + ["".join("qj"[int(d)] for d in format(k, "b")) for k in range(2, 29)])
names = list(dict.fromkeys(street(rng, rng.choice([4, 4, 5])) for _ in range(8700)))
names += [w for w in dict.fromkeys(rng.choice(names) + rng.choice(["way", "row", "end", "gate"]) for _ in range(60)) if w not in names]
rng.shuffle(names)
tests.append(case("h-large", True, names))
tests.append(case("h-large-long", True, ["".join(rng.choice("ab") for _ in range(30)) for _ in range(900)] + ["c" * k for k in range(1, 30)]))
(here / "tests.json").write_text(json.dumps(tests, separators=(",", ":")) + "\n")
print(len(tests), "tests", [(len(t["calls"][0]["args"][0]), len(t["expected"][0])) for t in tests])
