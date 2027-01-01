"""Regenerates tests.json deterministically from the Python reference solution, cross-checked
against every way to give the hooks of a number to its coats."""
import json, random, importlib.util, pathlib
from functools import lru_cache

here = pathlib.Path(__file__).parent
spec = importlib.util.spec_from_file_location("solution", here / "solution.py")
mod = importlib.util.module_from_spec(spec); spec.loader.exec_module(mod)

def brute(tickets):
    final, n = sorted(tickets), len(tickets)
    @lru_cache(None)
    def best(i, used):
        if i == n: return 0
        return min(abs(i - j) + best(i + 1, used | 1 << j) for j in range(n) if final[j] == tickets[i] and not used >> j & 1)
    return best(0, 0)


def case(id, hidden, tickets, explanation=None):
    got = mod.Solution().leastWalking(list(tickets))
    if len(tickets) <= 14: assert got == brute(tickets), id
    t = {"id": id, "hidden": hidden, "ctorArgs": [], "calls": [{"method": "leastWalking", "args": [tickets]}], "expected": [got]}
    if explanation: t["explanation"] = explanation
    return t


rng = random.Random(402)
for _ in range(400):  # more small rows than the file needs
    case("check", True, [rng.randint(0, 3) for _ in range(rng.randint(1, 9))])
tests = [
    case("s1", False, [8, 5, 8, 2], "3 steps for number 2, none for number 5, and 3 in total for the two coats with number 8."),
    case("s2", False, [4, 4, 1], "Number 1 moves 2 steps to the first hook. The two coats with number 4 need 2 steps in total to fill hooks 1 and 2."),
    case("s3", False, [-3, 0, 0, 7], "The row is already in order, so every coat stays."),
    case("h-one", True, [5]),
    case("h-all-equal", True, [6] * 12),
    case("h-reversed", True, list(range(13, 0, -1))),
    case("h-extremes", True, [10**9, -10**9, 0, 10**9, -10**9]),
    case("h-ones-zeros", True, [1, 0, 1, 1, 0, 0, 1, 0, 1, 0, 0, 1]),
    case("h-last-first", True, [2, 3, 4, 5, 6, 7, 8, 9, 1]),
]
for i, (n, top) in enumerate([(10, 3), (14, 4), (14, 100), (300, 20), (4000, 10**9)]):
    tests.append(case(f"h-rand-{i}", True, [rng.randint(-top if i == 4 else 0, top) for _ in range(n)]))
tests.append(case("h-large-two-numbers", True, [1] * 35000 + [0] * 35000))  # more than 2^31 steps
(here / "tests.json").write_text(json.dumps(tests, separators=(",", ":")) + "\n")
print(len(tests), "tests", [t["expected"][0] for t in tests])
