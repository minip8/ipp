"""Regenerates tests.json deterministically from the Python reference solution, cross-checked
against the set of all totals up to the heaviest weight, kept as bits of one integer."""
import json, random, importlib.util, pathlib

here = pathlib.Path(__file__).parent
spec = importlib.util.spec_from_file_location("solution", here / "solution.py")
mod = importlib.util.module_from_spec(spec); spec.loader.exec_module(mod)


def brute(weights):
    top = max(weights)
    made = 1
    for w in weights: made = (made | made << w) & ((1 << top + 1) - 1)
    return next((g for g in range(1, top + 1) if not made >> g & 1), -1)


def grouped(weights):
    """The follow-up without a full sort."""
    groups = [[] for _ in range(31)]
    for w in weights: groups[w.bit_length() - 1].append(w)
    reach = 0
    for g in groups:
        if g and min(g) > reach + 1: return reach + 1
        reach += sum(g)
    return -1


def case(id, hidden, weights, explanation=None):
    got = mod.Solution().firstMissing(list(weights))
    assert got == grouped(weights), id
    if max(weights) <= 20000 and len(weights) <= 3000: assert got == brute(weights), id
    t = {"id": id, "hidden": hidden, "ctorArgs": [], "calls": [{"method": "firstMissing", "args": [weights]}], "expected": [got]}
    if explanation: t["explanation"] = explanation
    return t


def gapless(rng, n, top):
    """Random weights that never leave a gap, each about a random share of what is allowed."""
    reach, out = 0, []
    for _ in range(n):
        w = rng.randint(max(1, out[-1] if out else 1), max(out[-1] if out else 1, min(top, reach + 1)))
        out.append(w); reach += w
    return out


rng = random.Random(283)
for _ in range(3000):
    w = [rng.randint(1, rng.choice([3, 8, 20])) for _ in range(rng.randint(1, 8))]
    assert mod.Solution().firstMissing(w) == brute(w) == grouped(w), w
tests = [
    case("s1", False, [4, 1, 12, 2, 3], "The weights below 12 add up to 10 and can make every total up to 10. 11 cannot be made."),
    case("s2", False, [2, 1, 5, 2], "The claim covers 1 to 5: 1, 2, 1 + 2, 2 + 2 and 5. It is true."),
    case("s3", False, [6, 2, 3], "There is no weight of 1 gram, so 1 is already impossible."),
    case("h-one", True, [1]),
    case("h-one-heavy", True, [10**9]),
    case("h-all-ones", True, [1] * 50),
    case("h-powers", True, [2**i for i in range(29, -1, -1)]),
    case("h-powers-off-by-one", True, [2**i + (i == 20) for i in range(30)]),
]
big = gapless(rng, 60, 10**9)
rng.shuffle(big)
tests.append(case("h-sum-passes-32-bits", True, big + [10**9] * 10))
for i, (n, top) in enumerate([(12, 60), (40, 2000), (300, 20000)]):
    w = gapless(rng, n, top)
    rng.shuffle(w)
    tests.append(case(f"h-true-{i}", True, w))
    cut = sorted(w)[:min(n // 2, 11)]
    w = cut + [min(20000, sum(cut) + 2)] + [20000] * 3
    rng.shuffle(w)
    tests.append(case(f"h-gap-{i}", True, w))
w = gapless(rng, 12000, 10**9)
small = [x for x in w if x < 10**8][:40]
late = small + [sum(small) + 2] + [rng.randint(sum(small) + 2, 10**9) for _ in range(8000)]
rng.shuffle(late)
tests.append(case("h-large-gap", True, late))
full = gapless(rng, 30, 10**6) + [rng.randint(1, 10**9) for _ in range(5000)]
full += [2**i for i in range(30)]
rng.shuffle(full)
tests.append(case("h-large-true", True, full))
(here / "tests.json").write_text(json.dumps(tests, separators=(",", ":")) + "\n")
print(len(tests), "tests")
