"""Regenerates tests.json deterministically from the Python reference solution, cross-checked
against a search over whole bunches, one change at a time, and against trying every target."""
import json, random, importlib.util, pathlib

here = pathlib.Path(__file__).parent
spec = importlib.util.spec_from_file_location("solution", here / "solution.py")
mod = importlib.util.module_from_spec(spec); spec.loader.exec_module(mod)
LETTERS = "abcdefghijklmnopqrstuvwxyz"


def search(bunch, kinds):
    """Breadth-first over the counts of `kinds` kinds, which may include kinds not in the bunch."""
    start = tuple(sorted(bunch.count(k) for k in LETTERS if k in bunch))
    start = (0,) * (kinds - len(start)) + start
    layer, seen = [start], {start}
    for steps in range(len(bunch) + 1):
        following = []
        for counts in layer:
            if len(set(counts) - {0}) <= 1: return steps
            for i, c in enumerate(counts):
                for changed in (c - 1, c + 1):
                    after = tuple(sorted(counts[:i] + (changed,) + counts[i + 1:]))
                    if changed >= 0 and after not in seen:
                        seen.add(after)
                        following.append(after)
        layer = following
    raise AssertionError(bunch)


def every_target(bunch):
    counts = [bunch.count(k) for k in LETTERS]
    return min(sum(min(c, abs(c - f)) for c in counts) for f in range(1, max(counts) + 2))


def case(id, hidden, bunch, explanation=None):
    assert 1 <= len(bunch) <= 10**5 and set(bunch) <= set(LETTERS), id
    got = mod.Solution().fewestChanges(bunch)
    assert got == every_target(bunch), id
    if len(bunch) <= 12 and len(set(bunch)) <= 5: assert got == search(bunch, len(set(bunch)) + 1), id
    t = {"id": id, "hidden": hidden, "ctorArgs": [], "calls": [{"method": "fewestChanges", "args": [bunch]}], "expected": [got]}
    if explanation: t["explanation"] = explanation
    return t


rng = random.Random(31)
def mixed(counts):
    flowers = [k for k, c in zip(rng.sample(LETTERS, len(counts)), counts) for _ in range(c)]
    rng.shuffle(flowers)
    return "".join(flowers)


for _ in range(400):
    bunch = mixed([rng.randint(1, 5) for _ in range(rng.randint(1, 4))])
    assert mod.Solution().fewestChanges(bunch) == search(bunch, len(set(bunch)) + 1) == every_target(bunch), bunch

tests = [
    case("s1", False, "rrrttlllly", "Take out the y, add a t and take out an l. Then r, t and l occur three times each."),
    case("s2", False, "pqpqqpw", "Take out the w. Then p and q occur three times each."),
    case("s3", False, "mmaxmomm", "Take out a, x and o, so that only m is left. A bunch of one kind is always even."),
    case("h-one", True, "z"),
    case("h-one-kind", True, "gggggggg"),
    case("h-all-once", True, LETTERS),
    case("h-already-even", True, "abcabcabc"),
    case("h-add", True, mixed([5, 5, 4])),
    case("h-cut-down", True, mixed([3, 3, 3, 3, 4, 5])),
    case("h-not-the-median", True, mixed([1, 1, 1, 9])),
    case("h-not-the-average", True, mixed([2, 2, 2, 11, 12, 13, 12])),
    case("h-middle-target", True, mixed([1, 2, 6, 7, 7, 8, 15])),
]
for i, (kinds, most) in enumerate([(5, 12), (26, 9), (26, 200), (12, 1500)]):
    tests.append(case(f"h-rand-{i}", True, mixed([rng.randint(1, most) for _ in range(kinds)])))
tests.append(case("h-large", True, mixed([rng.randint(2000, 3840) for _ in range(24)] + [60, 26000])[:10**5]))
tests.append(case("h-large-two-kinds", True, mixed([30000, 14000])))
(here / "tests.json").write_text(json.dumps(tests, separators=(",", ":")) + "\n")
print(len(tests), "tests")
