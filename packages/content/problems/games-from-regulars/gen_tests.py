"""Regenerates tests.json deterministically from the Python reference solution, cross-checked
against a count made separately for every game."""
import json, random, importlib.util, pathlib

here = pathlib.Path(__file__).parent
spec = importlib.util.spec_from_file_location("solution", here / "solution.py")
mod = importlib.util.module_from_spec(spec); spec.loader.exec_module(mod)

def brute(regulars, played):
    rows = []
    for game in sorted({g for r in regulars for g in r if g not in played}):
        fans = sum(1 for r in regulars if game in r and all(p in r for p in played))
        if fans: rows.append((fans, game))
    out = []
    for fans in range(len(regulars), 0, -1):
        out += [g for f, g in rows if f == fans]
    return out


def case(id, hidden, regulars, played, explanation=None):
    got = mod.Solution().suggest([list(r) for r in regulars], list(played))
    if len(regulars) <= 100: assert got == brute(regulars, played), id
    t = {"id": id, "hidden": hidden, "ctorArgs": [], "calls": [{"method": "suggest", "args": [regulars, played]}], "expected": [got]}
    if explanation: t["explanation"] = explanation
    return t


def name(i):
    s = ""
    for _ in range(3): i, r = divmod(i, 26); s = chr(97 + r) + s
    return s.lstrip("a") or "a"


def rand(rng, n, pool, longest, known):
    """Regulars lean towards the same few games, so that several of them match."""
    names = [name(i * 7 + 3) for i in range(pool)]
    rng.shuffle(names)
    regulars = []
    for _ in range(n):
        size = rng.randint(0, longest)
        likes = [g for i, g in enumerate(names) if rng.random() < 0.9 and i < known] + rng.sample(names, size)
        likes = list(dict.fromkeys(likes))[:50]
        rng.shuffle(likes)
        regulars.append(likes)
    return regulars, rng.sample(names[:known], known)


rng = random.Random(16)
many = [name(i) for i in range(50)]
tests = [
    case("s1", False, [["azul", "chess", "go"], ["chess", "go", "hex"], ["go", "hex", "risk"], ["azul", "chess", "go", "risk"]], ["go", "chess"],
         "Regulars 0, 1 and 3 match. azul has two of them; hex and risk have one each and go in alphabetical order."),
    case("s2", False, [["uno"], ["uno", "ludo"], ["dixit", "ludo"]], [], "The newcomer has played nothing, so all three regulars match. ludo and uno have two each, dixit has one."),
    case("s3", False, [["chess", "go"], ["go", "hex"]], ["chess", "hex"], "Each regular has played only one of the two games, so nobody matches."),
    case("h-same-list", True, [["go", "chess"], ["chess", "go"]], ["chess", "go"]),
    case("h-empty-regular", True, [[], [], ["go"]], []),
    case("h-all-empty", True, [[]], []),
    case("h-unknown-game", True, [["go", "hex"], ["go"]], ["go", "mahjong"]),
    case("h-prefix-names", True, [["go", "gob", "g"], ["go", "goa", "gob"], ["go", "gobang", "ga"]], ["go"]),
    case("h-longer-than-any", True, [["a"], ["b"], ["a", "b"]], ["a", "b", "c"]),
    case("h-near-misses", True, [many[:i] + many[i + 1:] for i in range(50)] + [many], many[:49]),
    case("h-popular-elsewhere", True, [["hex", "risk"]] * 5 + [["go", "risk"], ["go", "zoo"], ["go", "zoo"]], ["go"]),
]
for i, a in enumerate([(5, 6, 4, 1), (20, 12, 8, 2), (60, 40, 20, 3), (100, 150, 40, 5), (100, 26, 26, 0)]):
    tests.append(case(f"h-rand-{i}", True, *rand(rng, *a)))
tests.append(case("h-large", True, *rand(rng, 1000, 1500, 40, 6)))
(here / "tests.json").write_text(json.dumps(tests, separators=(",", ":")) + "\n")
print(len(tests), "tests")
