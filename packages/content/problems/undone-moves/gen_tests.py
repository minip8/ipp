"""Regenerates tests.json deterministically from the Python reference solution, cross-checked
against deleting one pair at a time, in random order."""
import json, random, importlib.util, pathlib
from itertools import product

here = pathlib.Path(__file__).parent
spec = importlib.util.spec_from_file_location("solution", here / "solution.py")
mod = importlib.util.module_from_spec(spec); spec.loader.exec_module(mod)

rng = random.Random(250)
PAIRS = {"UD", "DU", "LR", "RL"}


def brute(moves):
    for _ in range(len(moves) // 2 + 1):
        spots = [i for i in range(len(moves) - 1) if moves[i:i + 2] in PAIRS]
        if not spots: return moves
        i = rng.choice(spots)
        moves = moves[:i] + moves[i + 2:]
    return moves


def case(id, hidden, moves, explanation=None):
    got = mod.Solution().tidyMoves(moves)
    if len(moves) <= 500: assert got == brute(moves), id
    t = {"id": id, "hidden": hidden, "ctorArgs": [], "calls": [{"method": "tidyMoves", "args": [moves]}], "expected": [got]}
    if explanation: t["explanation"] = explanation
    return t


rand = lambda n, letters="UDLR": "".join(rng.choice(letters) for _ in range(n))
back = lambda s: s[::-1].translate(str.maketrans("UDLR", "DURL"))

for n in range(1, 8):
    for m in product("UDLR", repeat=n):
        assert mod.Solution().tidyMoves("".join(m)) == brute("".join(m)), m

nested = rand(50000, "UR")
tests = [
    case("s1", False, "RUDLLUR", "Deleting UD gives RLLUR, and deleting RL gives LUR, where no neighbours are opposites."),
    case("s2", False, "ULDR", "U and D are opposites but not neighbours, and neither are L and R, so nothing is deleted."),
    case("s3", False, "LUDRDU", "Deleting both pairs of U and D leaves LR, which is deleted as well."),
    case("h-one", True, "D"),
    case("h-pair", True, "RL"),
    case("h-equal", True, "UUUU"),
    case("h-odd", True, "DUDUD"),
    case("h-nested", True, "ULURDDRULDLURD"),
    case("h-restart", True, "UDLRUDLLRRU"),
    case("h-rand-small", True, rand(20)),
    case("h-rand-two-letters", True, rand(300, "LR")),
    case("h-there-and-back", True, (lambda s: s + "L" + back(s))(rand(200))),
    case("h-rand", True, rand(500)),
    case("h-large-rand", True, rand(40000)),
    case("h-large-nested", True, nested + back(nested)),
    case("h-large-flat", True, "UDRL" * 25000),
    case("h-large-kept", True, rand(40000, "UL")),
]
(here / "tests.json").write_text(json.dumps(tests, separators=(",", ":")) + "\n")
print(len(tests), "tests", [t["expected"][0][:12] for t in tests])
