"""Regenerates tests.json deterministically from the Python reference solution, cross-checked
against a list of snapshots with a position in it."""
import json, random, importlib.util, pathlib

here = pathlib.Path(__file__).parent
spec = importlib.util.spec_from_file_location("solution", here / "solution.py")
mod = importlib.util.module_from_spec(spec); spec.loader.exec_module(mod)

def brute(calls):
    shots, at, out = [()], 0, []
    for name, *args in calls:
        if name == "run":
            shots = shots[:at + 1] + [shots[at] + (args[0],)]
            at += 1
        elif name == "undo": at = max(at - 1, 0)
        else: at = min(at + 1, len(shots) - 1)
        out.append(list(shots[at]))
    return out


def case(id, hidden, text, explanation=None):
    calls = [("undo",) if w == "-" else ("redo",) if w == "+" else ("run", w) for w in text.split()]
    o = mod.CueHistory()
    got = [getattr(o, name)(*args) for name, *args in calls]
    assert got == brute(calls), id
    t = {"id": id, "hidden": hidden, "ctorArgs": [], "calls": [{"method": name, "args": args} for name, *args in calls], "expected": got}
    if explanation: t["explanation"] = explanation
    return t


def rand(rng, n, weights, longest=3):
    words = ["".join(rng.choice("abcdefgh") for _ in range(rng.randint(1, longest))) for _ in range(12)]
    return " ".join(rng.choices([rng.choice(words), "-", "+"], weights)[0] for _ in range(n))


rng = random.Random(41)
tests = [
    case("s1", False, "dawn storm - - + fog +", "The redo after the two undos brings \"dawn\" back. Running \"fog\" forgets \"storm\", so the last redo changes nothing."),
    case("s2", False, "- + blue - - +", "The first undo and redo find nothing to act on. Later the second undo in a row finds the history empty, and the redo still brings \"blue\" back."),
    case("s3", False, "red red - red +", "Each run of \"red\" is an entry of its own. The third run forgets the one that was taken back, so the redo changes nothing."),
    case("h-one", True, "a"),
    case("h-only-undo", True, "- - -"),
    case("h-only-redo", True, "+ + a +"),
    case("h-all-the-way", True, "a b c d e - - - - - - + + + + + +"),
    case("h-branch", True, "a b c - - x + - - + + y - + +"),
    case("h-run-after-full-undo", True, "a b - - c + - - + + +"),
    case("h-long-names", True, "abcdefghijkl abcdefghijk - + abcdefghijkl - - +"),
    case("h-same-again", True, "a b - b + - - + + +"),
]
for i, (n, w) in enumerate([(30, (1, 1, 1)), (100, (3, 3, 2)), (200, (2, 2, 2)), (200, (4, 4, 3)), (80, (3, 1, 1))]):
    tests.append(case(f"h-rand-{i}", True, rand(rng, n, w)))
tests.append(case("h-large", True, " ".join([rand(rng, 40, (1, 0, 0), 1), "- " * 45, "+ " * 45, rand(rng, 870, (4, 7, 4), 1)])))
(here / "tests.json").write_text(json.dumps(tests, separators=(",", ":")) + "\n")
print(len(tests), "tests")
