"""Regenerates tests.json deterministically from the Python reference solution, cross-checked
against a simulation that keeps the whole hall for every hour."""
import json, random, importlib.util, pathlib

here = pathlib.Path(__file__).parent
spec = importlib.util.spec_from_file_location("solution", here / "solution.py")
mod = importlib.util.module_from_spec(spec); spec.loader.exec_module(mod)

def brute(hall, spread, crash, repair):
    R, C = len(hall), len(hall[0])
    best = R * C
    for line in range(R + C + 1):
        # a number above 0 is the hours an infected machine still has until it is patched
        code = {".": 0, "*": repair, "P": "P", "X": "X"}
        g = {(r, c): "off" if line == r or line == R + c else code[hall[r][c]] for r in range(R) for c in range(C)}
        before = sum(v == "X" for v in g.values())
        ill = lambda v: isinstance(v, int) and v > 0
        for _ in range(R * C * repair + 1):
            old = dict(g)
            for (r, c), v in old.items():
                if not isinstance(v, int): continue
                k = sum(ill(old.get((r + a, c + b))) for a in (-1, 0, 1) for b in (-1, 0, 1) if a or b)
                if v == 0: g[r, c] = repair if k >= spread else 0
                elif k >= crash: g[r, c] = "X"
                else: g[r, c] = v - 1 or "P"
            if not any(map(ill, g.values())): break
        best = min(best, sum(v == "X" for v in g.values()) - before)
    return best


def case(id, hidden, hall, spread, crash, repair, explanation=None):
    got = mod.Solution().fewestCrashes(list(hall), spread, crash, repair)
    assert got == brute(hall, spread, crash, repair), id
    t = {"id": id, "hidden": hidden, "ctorArgs": [], "calls": [{"method": "fewestCrashes", "args": [hall, spread, crash, repair]}], "expected": [got]}
    if explanation: t["explanation"] = explanation
    return t


def rand(rng, R, C, weights):
    return ["".join(rng.choices(".*PX", weights, k=C)) for _ in range(R)]


rng = random.Random(11)
for _ in range(1500):
    a = rand(rng, rng.randint(1, 5), rng.randint(1, 5), (6, 3, 1, 1)), rng.randint(1, 4), rng.randint(1, 4), rng.randint(1, 3)
    assert mod.Solution().fewestCrashes(*a) == brute(*a), a

snake = ["............" if r % 4 == 0 else "PPPPPPPPPPP." if r % 4 == 1 else "............" if r % 4 == 2 else ".PPPPPPPPPPP" for r in range(12)]
snake[0] = "*" + snake[0][1:]
snake[5] = "PPPPP" + snake[5][5:]
snake[11] = "**" + snake[11][2:]
snake[6] = snake[6][:5] + "**" + snake[6][7:]
tests = [
    case("s1", False, [".*.", "*.*", "..."], 2, 2, 2, "With row 1 off, only the machine at (0, 1) is infected. It has no infected neighbours and is patched at hour 2."),
    case("s2", False, ["*.*", "...", "*.*"], 1, 3, 1,
         "Every choice leaves at least two infected machines at hour 0; all of them are patched at hour 1, just as the clean machines around them are infected. With row 1 off, those are (0, 1) and (2, 1), which have no infected neighbours."),
    case("s3", False, ["**P**", "**X**", "PP.PP", "**.**", "**P**"], 8, 3, 5,
         "Each corner has four infected machines with three infected neighbours each, so all four crash at once. One line can break up at most two of the corners, and the other two lose eight machines."),
    case("h-one", True, ["*"], 1, 1, 1),
    case("h-none-infected", True, ["..P", "X.."], 1, 1, 3),
    case("h-all-infected", True, ["*" * 12] * 12, 1, 5, 2),
    case("h-crash-before-repair", True, ["**.", "**.", "...", ".**", ".**"], 3, 3, 1),
    case("h-quiet-hours", True, ["*..*..*", ".......", "*..*..*"], 2, 2, 5),
    case("h-firebreak", True, ['.*...**', '....P..', '.......', '.......', '..*...*', '*.....P', '...*...'], 2, 3, 2),
    case("h-snake", True, snake, 1, 2, 5),
    case("h-one-row", True, ["*..P.*..X..*"], 1, 1, 2),
]
for i, (R, C, w, s, k, q) in enumerate([(6, 7, (6, 2, 1, 1), 2, 3, 2), (9, 9, (8, 1, 1, 0), 1, 4, 1), (12, 5, (9, 2, 1, 1), 2, 3, 3), (12, 12, (20, 2, 1, 1), 2, 4, 2),
                                        (12, 12, (20, 1, 2, 1), 1, 3, 5), (12, 12, (10, 4, 1, 1), 3, 4, 3), (12, 12, (12, 3, 1, 1), 3, 5, 5)]):
    tests.append(case(f"h-rand-{i}", True, rand(rng, R, C, w), s, k, q))
(here / "tests.json").write_text(json.dumps(tests, separators=(",", ":")) + "\n")
print(len(tests), "tests", [t["expected"][0] for t in tests])
