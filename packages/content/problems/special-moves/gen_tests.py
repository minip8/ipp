"""Regenerates tests.json deterministically from the Python reference solution, cross-checked
against comparing the whole history with every move."""
import json, random, importlib.util, pathlib

here = pathlib.Path(__file__).parent
spec = importlib.util.spec_from_file_location("solution", here / "solution.py")
mod = importlib.util.module_from_spec(spec); spec.loader.exec_module(mod)

KEYS = "UDLRPK"


def brute(calls):
    moves, history, out = {}, "", []
    for method, *args in calls:
        if method == "addMove":
            moves[args[0]] = args[1]
            out.append(None)
            continue
        found = []
        for key in args[0]:
            history += key
            found += [moves[s] for s in sorted(moves, key=len) if history.endswith(s)]
        out.append(found if method == "press" else len(found))
    return out


def case(id, hidden, calls, explanation=None, check=True):
    o = mod.MoveDetector()
    got = [getattr(o, method)(*args) for method, *args in calls]
    if check: assert got == brute(calls), id
    t = {"id": id, "hidden": hidden, "ctorArgs": [], "calls": [{"method": m, "args": a} for m, *a in calls], "expected": got}
    if explanation: t["explanation"] = explanation
    return t


def add(s, name): return ("addMove", s, name)
def press(keys): return [("press", k) for k in keys]


rng = random.Random(23)
def word(keys, low, high): return "".join(rng.choice(keys) for _ in range(rng.randint(low, high)))


def rand(n, keys, longest, weights=(2, 6, 1)):
    calls = []
    for i in range(n):
        kind = rng.choices("apr", weights)[0]
        if kind == "a": calls.append(add(word(keys, 1, longest), f"m{chr(97 + i % 26)}{chr(97 + i // 26 % 26)}"))
        elif kind == "p": calls += press(rng.choice(keys))
        else: calls.append(("replay", word(keys, 1, 12)))
    return calls


long = word("UD", 199, 199)
tests = [
    case("s1", False, [add("RP", "Jab"), add("DRP", "Comet"), *press("DRP"), add("PDRP", "Echo"), ("replay", "DRPK"),
                       add("PK", "Sweep"), add("KP", "Flip"), *press("P")],
         "The first P ends both RP and DRP. In the recording, P ends RP, DRP and PDRP, whose first key was pressed before the recording. PK was added after its keys were pressed, so no press completed it; the last press ends KP."),
    case("s2", False, [add("UUD", "Drop"), *press("UUUD"), add("UUD", "Dive"), *press("UUD")],
         "The last three of the keys U, U, U, D are UUD. The second addMove only gives that move a new name."),
    case("s3", False, [*press("LR"), add("LRL", "Spin"), *press("LRL"), ("replay", "RLK")],
         "The L and R from before the move was added count. Each L after that ends another LRL, which shares keys with the one before it; the recording holds one more."),
    case("h-no-moves", True, [*press("UDK"), ("replay", "UDLRPK")]),
    case("h-one-key", True, [add("K", "Kick"), *press("KPKK"), ("replay", "KKKP"), add("P", "Punch"), *press("PK")]),
    case("h-gap-in-suffixes", True, [add("UDLRPK", "Full"), add("K", "Kick"), add("LRPK", "Half"), *press("UDLRPK"), *press("DLRPK"), *press("LLRPK")]),
    case("h-same-name", True, [add("UD", "Twin"), add("D", "Twin"), add("RUD", "Twin"), *press("RUD"), ("replay", "RUDUD")]),
    case("h-long-added-late", True, [add("UD", "Tap"), ("replay", "K" * 50 + long), add(long + "P", "Epic"), *press("P"),
                                     add("P", "Punch"), ("replay", long), *press("P"), ("replay", long[1:] + "P")]),
    case("h-nested-suffixes", True, [add(("UD" * 100)[-k:], f"n{chr(96 + k)}") for k in range(20, 0, -1)] + press("UDUDUDUDUDUUDUDUD")),
    case("h-rand-two-keys", True, rand(200, "UD", 5)),
    case("h-rand-three-keys", True, rand(400, "LRP", 6)),
    case("h-rand-late-moves", True, rand(400, "PK", 9, (4, 3, 2))),
    case("h-rand-six-keys", True, rand(500, KEYS, 3, (1, 4, 1))),
]
deep = [add("U" * k, "deep") for k in range(1, 201)]
tests.append(case("h-deep", True, deep + press("UUU") + [("replay", "U" * 3000 + "D" + "U" * 150)]))
many = [add(word(KEYS, 4, 9), f"m{chr(97 + i // 26 % 26)}{chr(97 + i % 26)}") for i in range(1000)]
tests.append(case("h-large", True, many + [("replay", word(KEYS, 15000, 15000)) for _ in range(2)], check=False))
(here / "tests.json").write_text(json.dumps(tests, separators=(",", ":")) + "\n")
print(len(tests), "tests")
