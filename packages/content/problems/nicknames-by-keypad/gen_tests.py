"""Regenerates tests.json deterministically from the Python reference solution, cross-checked
against comparing every nickname letter by letter."""
import json, random, importlib.util, pathlib

here = pathlib.Path(__file__).parent
spec = importlib.util.spec_from_file_location("solution", here / "solution.py")
mod = importlib.util.module_from_spec(spec); spec.loader.exec_module(mod)

PAD = {"2": "abc", "3": "def", "4": "ghi", "5": "jkl", "6": "mno", "7": "pqrs", "8": "tuv", "9": "wxyz"}


def brute(names, digits):
    return [n for n in names if len(n) == len(digits) and all(c in PAD[d] for c, d in zip(n, digits))]


def case(id, hidden, names, calls, explanation=None):
    assert len(set(names)) == len(names) and all(1 <= len(n) <= 15 for n in names), id
    o = mod.NicknameFinder(list(names))
    got = [list(o.find(d)) for d in calls]
    if len(names) * len(calls) <= 200000: assert got == [brute(names, d) for d in calls], id
    t = {"id": id, "hidden": hidden, "ctorArgs": [names], "calls": [{"method": "find", "args": [d]} for d in calls], "expected": got}
    if explanation: t["explanation"] = explanation
    return t


def rand(rng, groups, most, calls, shortest, longest, keys="23456789"):
    """Up to `most` names for each of `groups` digit strings; calls are mostly those strings and near misses."""
    codes = ["".join(rng.choice(keys) for _ in range(rng.randint(shortest, longest))) for _ in range(groups)]
    names = list(dict.fromkeys("".join(rng.choice(PAD[d]) for d in c) for c in codes for _ in range(rng.randint(1, most))))
    rng.shuffle(names)
    asked = []
    for _ in range(calls):
        c, kind = rng.choice(codes), rng.randrange(6)
        if kind == 0: c = c[:-1] or "2"
        if kind == 1: c = (c + rng.choice(keys))[:15]
        if kind == 2: c = c[1:] + c[0]
        asked.append(c)
    return names, asked


rng = random.Random(15)
tests = [
    case("s1", False, ["cow", "amy", "bowie", "box", "kit"], ["269", "26943", "26"],
         "The keys 2, 6, 9 spell cow, amy and box, listed in phone book order. bowie needs two more keys, and nobody is spelled by 2, 6 alone."),
    case("s2", False, ["zed", "wes", "pip", "sis"], ["933", "937", "747", "333"],
         "9 is the key of both z and w, but zed ends with d on key 3 and wes with s on key 7. pip and sis both need 7, 4, 7."),
    case("s3", False, ["bo", "abo", "a", "b"], ["2", "26", "22", "226"],
         "a and b are both on key 2. Nobody is spelled by 2, 2: abo needs a 6 as well."),
    case("h-every-letter", True, list("zyxwvutsrqponmlkjihgfedcba"), list("23456789")),
    case("h-one-name", True, ["q"], ["7", "77", "8", "7"]),
    case("h-longest", True, ["s" * 15, "p" * 15, "z" * 15, "sp" * 7 + "s", "s" * 14], ["7" * 15, "9" * 15, "7" * 14, "7" * 13]),
    case("h-all-same-keys", True, [a + b + c for a in "srqp" for b in "wxyz" for c in "pqrs"], ["797", "79", "797", "977"]),
    case("h-miss-again", True, ["gus", "hur", "ivs"], ["486", "487", "486", "487", "4", "486"]),
]
for i, a in enumerate([(6, 3, 20, 1, 3, "27"), (30, 4, 80, 2, 4), (100, 3, 200, 1, 6), (60, 5, 150, 3, 5, "79"), (300, 2, 300, 10, 15)]):
    tests.append(case(f"h-rand-{i}", True, *rand(rng, *a)))
tests.append(case("h-large", True, *rand(rng, 1300, 3, 2300, 5, 9)))
(here / "tests.json").write_text(json.dumps(tests, separators=(",", ":")) + "\n")
print(len(tests), "tests")
