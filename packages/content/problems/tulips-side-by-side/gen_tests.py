"""Regenerates tests.json deterministically from the Python reference solution, cross-checked
against every subset of the tulips and, for longer rows, against counting runs."""
import json, random, importlib.util, itertools, pathlib

here = pathlib.Path(__file__).parent
spec = importlib.util.spec_from_file_location("solution", here / "solution.py")
mod = importlib.util.module_from_spec(spec); spec.loader.exec_module(mod)

def brute(s):
    rows = ([c for c, keep in zip(s, mask) if keep] for mask in itertools.product((0, 1), repeat=len(s)))
    return max(sum(a == b for a, b in zip(row, row[1:])) for row in rows)


def by_runs(s):
    runs = [len(list(g)) for _, g in itertools.groupby(s)]
    gain = sum((len(list(g)) + 1) // 2 for single, g in itertools.groupby(runs[1:-1], key=lambda r: r == 1) if single)
    return len(s) - len(runs) + gain


for n in range(1, 11):
    for p in itertools.product("RY", repeat=n):
        assert mod.Solution().mostPairs("".join(p)) == brute(p) == by_runs(p), p


def case(id, hidden, s, explanation=None):
    assert 1 <= len(s) <= 2 * 10**5 and set(s) <= {"R", "Y"}
    got = mod.Solution().mostPairs(s)
    assert got == by_runs(s), id
    if len(s) <= 14: assert got == brute(s), id
    t = {"id": id, "hidden": hidden, "ctorArgs": [], "calls": [{"method": "mostPairs", "args": [s]}], "expected": [got]}
    if explanation: t["explanation"] = explanation
    return t


def rand(rng, n, stay):
    """Each tulip has the colour of the one before with probability stay."""
    s = [rng.choice("RY")]
    for _ in range(n - 1): s.append(s[-1] if rng.random() < stay else "RY"[s[-1] == "R"])
    return "".join(s)


rng = random.Random(83)
tests = [
    case("s1", False, "RRYRYY", "RRRYY is left without the first yellow tulip. It has two red pairs and one yellow pair."),
    case("s2", False, "YRYRY", "Without the two red tulips, YYY is left, with two pairs."),
    case("s3", False, "RY", "Two different tulips make no pair, and one tulip alone does not either."),
    case("h-one", True, "Y"),
    case("h-one-colour", True, "R" * 12),
    case("h-ends-worse", True, "RRRRY"),
    case("h-starts-worse", True, "YRRRR"),
    case("h-two-blocks", True, "YYYYYRRRRRR"),
    case("h-runs-of-two", True, "RRYYRRYYRRYY"),
    case("h-single-groups", True, "RRYRYRRRYYRYYY"),
    case("h-alternating", True, "RY" * 500),
    case("h-rand-0", True, rand(rng, 14, 0.5)),
    case("h-rand-1", True, rand(rng, 200, 0.3)),
    case("h-rand-2", True, rand(rng, 1000, 0.5)),
    case("h-rand-3", True, rand(rng, 5000, 0.8)),
    case("h-large", True, rand(rng, 170000, 0.4)),
]
(here / "tests.json").write_text(json.dumps(tests, separators=(",", ":")) + "\n")
print(len(tests), "tests")
