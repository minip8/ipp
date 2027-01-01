"""Regenerates tests.json deterministically from the Python reference solution, cross-checked
against trying every order of slides on short lanes."""
import json, random, importlib.util, pathlib
from functools import lru_cache
from itertools import product

here = pathlib.Path(__file__).parent
spec = importlib.util.spec_from_file_location("solution", here / "solution.py")
mod = importlib.util.module_from_spec(spec); spec.loader.exec_module(mod)

@lru_cache(maxsize=None)
def brute(lane):
    best = 0
    for i, square in enumerate(lane):
        if square != "P": continue
        end = i
        while end + 1 < len(lane) and lane[end + 1] == ".": end += 1
        if end == i: continue
        after = lane[:i] + "." * (end - i) + "P" + lane[end + 1:]
        best = max(best, end - i + 1 + brute(after))
    return best


def case(id, hidden, lane, explanation=None):
    assert 1 <= len(lane) <= 10**5 and set(lane) <= {"P", "."}, id
    got = mod.Solution().mostClaps(lane)
    if len(lane) <= 14: assert got == brute(lane), id
    t = {"id": id, "hidden": hidden, "ctorArgs": [], "calls": [{"method": "mostClaps", "args": [lane]}], "expected": [got]}
    if explanation: t["explanation"] = explanation
    return t


def rand(rng, n, share):
    return "".join("P" if rng.random() < share else "." for _ in range(n))


for n in range(1, 12):  # cross-check only
    for squares in product("P.", repeat=n):
        lane = "".join(squares)
        assert mod.Solution().mostClaps(lane) == brute(lane), lane

rng = random.Random(11)
tests = [
    case("s1", False, "P.P..", "2 + 3 + 3 claps, as in the table."),
    case("s2", False, ".P...", "The penguin slides over three squares at once: 3 + 1 claps. The square to its left plays no part."),
    case("s3", False, "..PPP", "All penguins stand at the right end already, so nobody can slide."),
    case("h-one-penguin", True, "P"),
    case("h-one-empty", True, "."),
    case("h-all-empty", True, "......"),
    case("h-all-penguins", True, "PPPPPPP"),
    case("h-block", True, "PPPP."),
    case("h-many-runs", True, "P.P.P.P.P.P."),
    case("h-long-runs", True, "..P....PP...P."),
]
for i, (n, share) in enumerate([(13, 0.5), (14, 0.3), (60, 0.7), (1000, 0.5)]):
    tests.append(case(f"h-rand-{i}", True, rand(rng, n, share)))
tests.append(case("h-half-and-half", True, "P" * 20000 + "." * 20000))
tests.append(case("h-large", True, "P." * 50000))
(here / "tests.json").write_text(json.dumps(tests, separators=(",", ":")) + "\n")
print(len(tests), "tests")
