"""Regenerates tests.json deterministically from the Python reference solution, cross-checked
against writing out every expression and evaluating the text."""
import json, itertools, importlib.util, pathlib

here = pathlib.Path(__file__).parent
spec = importlib.util.spec_from_file_location("solution", here / "solution.py")
mod = importlib.util.module_from_spec(spec); spec.loader.exec_module(mod)

values = {}  # n -> value -> expressions


def brute(n, target):
    if n not in values:
        values[n] = {}
        for front in ("", "-"):
            for gaps in itertools.product(("", "-", "+"), repeat=n - 1):
                text = front + "1" + "".join(g + str(i) for i, g in enumerate(gaps, 2))
                values[n].setdefault(eval(text), []).append(text)
    return sorted(values[n].get(target, []))


def case(id, hidden, n, target, explanation=None):
    got = mod.Solution().expressions(n, target)
    assert got == brute(n, target), id
    t = {"id": id, "hidden": hidden, "ctorArgs": [], "calls": [{"method": "expressions", "args": [n, target]}], "expected": [got]}
    if explanation: t["explanation"] = explanation
    return t


tests = [
    case("s1", False, 5, 0, "-12 + 3 + 4 + 5 = 0 and 12 - 3 - 4 - 5 = 0. The one that starts with - comes first."),
    case("s2", False, 3, 15, "12 + 3 = 15. No other choice of signs for 1, 2, 3 gives 15."),
    case("s3", False, 5, 3, "All three use single digits only: -1+2+3+4-5, -1-2-3+4+5 and 1-2+3-4+5 are 3."),
    case("h-one-digit", True, 1, 1),
    case("h-one-digit-minus", True, 1, -1),
    case("h-one-digit-none", True, 1, 0),
    case("h-join-negative", True, 2, -12),
    case("h-join-after-minus", True, 3, -22),
    case("h-join-after-plus", True, 3, 24),
    case("h-all-joined", True, 9, 123456789),
    case("h-all-joined-minus", True, 9, -123456789),
    case("h-too-big", True, 9, 10**9),
    case("h-first-gap-in-values", True, 9, 211),
    case("h-hundred", True, 9, 100),
    case("h-minus-hundred", True, 9, -100),
    case("h-zero", True, 9, 0),
    case("h-most", True, 9, 9),
    case("h-eight", True, 8, 10),
    case("h-six", True, 6, -33),
]
# For every n, also check about 40 of the values that occur.
for n in range(1, 10):
    brute(n, 0)
    for target in list(values[n])[::max(1, len(values[n]) // 40)]:
        assert mod.Solution().expressions(n, target) == brute(n, target)
(here / "tests.json").write_text(json.dumps(tests, separators=(",", ":")) + "\n")
print(len(tests), "tests", {t["id"]: len(t["expected"][0]) for t in tests})
