"""Regenerates tests.json deterministically from the Python reference solution, cross-checked
against the rule followed literally, and against the properties every good plan has."""
import json, random, importlib.util, pathlib

here = pathlib.Path(__file__).parent
spec = importlib.util.spec_from_file_location("solution", here / "solution.py")
mod = importlib.util.module_from_spec(spec); spec.loader.exec_module(mod)

def brute(cash, minimum):
    tills, moves = list(cash), []
    for _ in range(2 * len(cash) + 1):
        short = [i for i, c in enumerate(tills) if c < minimum]
        spare = [i for i, c in enumerate(tills) if c > minimum]
        if not short or not spare: break
        a, b = spare[0], short[0]
        amount = min(minimum - tills[b], tills[a] - minimum)
        tills[a] -= amount; tills[b] += amount
        moves.append([a, b, amount])
    else: assert False, "the plan never ends"
    assert sum(tills) == sum(cash) and min(tills) >= 0
    assert (min(tills) >= minimum) == (sum(cash) >= minimum * len(cash))
    return moves


def case(id, hidden, cash, minimum, explanation=None):
    got = mod.Solution().planMoves(list(cash), minimum)
    if len(cash) <= 300: assert got == brute(cash, minimum), id
    t = {"id": id, "hidden": hidden, "ctorArgs": [], "calls": [{"method": "planMoves", "args": [cash, minimum]}], "expected": [got]}
    if explanation: t["explanation"] = explanation
    return t


rng = random.Random(12)
for _ in range(500):
    case("check", True, [rng.randint(0, 9) for _ in range(rng.randint(1, 8))], rng.randint(1, 9))
n = 4500
tests = [
    case("s1", False, [40, 250, 100, 130, 0], 100, "Till 1 has 150 to spare: 60 go to till 0 and the other 90 to till 4, which gets its last 10 from till 3."),
    case("s2", False, [10, 30, 20, 45], 30, "Only till 3 has spare money, 15 in all. Till 0 needs 20 and gets all of it, so tills 0 and 2 stay short."),
    case("s3", False, [50, 70, 50], 50, "No till is short, so nothing moves."),
    case("h-one-short", True, [3], 5),
    case("h-one-spare", True, [8], 5),
    case("h-all-empty", True, [0, 0, 0], 1),
    case("h-pairs-settle-together", True, [0, 20, 5, 15, 10, 0, 20], 10),
    case("h-one-giver", True, [10**9, 0, 1, 2, 3, 4], 10**8),
    case("h-many-givers", True, [3, 11, 11, 11, 12, 11, 10, 11, 15], 10),
    case("h-short-last", True, [7, 7, 9, 6, 0], 6),
    case("h-exact-total", True, [0, 8, 1, 7, 4], 4),
    case("h-one-too-few", True, [0, 8, 1, 6, 4], 4),
    case("h-big-amounts", True, [0, 10**9, 0, 10**9, 10**9, 1], 5 * 10**8),
    case("h-rand-small", True, [rng.randint(0, 200) for _ in range(12)], 90),
    case("h-rand-rich", True, [rng.randint(0, 10**9) for _ in range(150)], 3 * 10**8),
    case("h-rand-poor", True, [rng.randint(0, 1000) for _ in range(300)], 700),
    case("h-large", True, [rng.randint(0, 200) for _ in range(n)], 100),
    case("h-large-halves", True, [1 + i % 2 for i in range(n)] + [9 - i % 2 for i in range(n)], 5),
]
(here / "tests.json").write_text(json.dumps(tests, separators=(",", ":")) + "\n")
print(len(tests), "tests")
