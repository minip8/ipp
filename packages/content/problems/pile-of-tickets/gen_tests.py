"""Regenerates tests.json deterministically from the Python reference solution, cross-checked
against a plain list that is scanned in every call."""
import json, random, importlib.util, pathlib

here = pathlib.Path(__file__).parent
spec = importlib.util.spec_from_file_location("solution", here / "solution.py")
mod = importlib.util.module_from_spec(spec); spec.loader.exec_module(mod)

def brute(start, calls):
    pile, out = list(start), []
    for name, *args in calls:
        if name == "add":
            pile.append(args[0]); out.append(None)
        elif not pile:
            out.append(-1)
        else:
            at = len(pile) - 1
            if name in ("most", "takeMost"):
                at = max(range(len(pile)), key=lambda i: (pile[i], i))
            out.append(pile[at])
            if name.startswith("take"): del pile[at]
    return out


def case(id, hidden, start, calls, explanation=None):
    o = mod.TicketPile(list(start))
    got = [getattr(o, name)(*args) for name, *args in calls]
    if len(start) + len(calls) <= 2000: assert got == brute(start, calls), id
    t = {"id": id, "hidden": hidden, "ctorArgs": [start], "calls": [{"method": name, "args": args} for name, *args in calls], "expected": got}
    if explanation: t["explanation"] = explanation
    return t


def rand(rng, start, n, values, weights):
    calls = []
    for name in rng.choices(["add", "top", "takeTop", "most", "takeMost"], weights, k=n):
        calls.append((name, rng.randint(1, values)) if name == "add" else (name,))
    return [rng.randint(1, values) for _ in range(start)], calls


def each(text):
    return [("add", int(w)) if w.isdigit() else (w,) for w in text.split()]


rng = random.Random(159)
tests = [
    case("s1", False, [4, 9, 2], each("9 takeMost top most takeMost takeTop takeTop takeTop"),
         "The first takeMost removes the 9 on top, not the one further down. At the end the pile is empty, so takeTop returns -1."),
    case("s2", False, [], each("most takeMost 5 7 6 takeMost takeTop top most"),
         "Nothing can be taken from the empty pile. Then 7 leaves from the middle of 5, 7, 6, and the ticket on top is still 6."),
    case("s3", False, [8, 3, 8, 1], each("takeMost takeTop top most takeTop takeTop most"),
         "The upper 8 is taken first: 8, 3, 1 is left. Taking 1 and 3 from the top leaves the lower 8."),
    case("h-empty", True, [], each("top takeTop most takeMost top 1 top most takeMost most top takeTop 2 takeTop takeMost")),
    case("h-all-equal", True, [7] * 6, each("takeMost takeTop most takeMost 7 7 takeTop takeMost top takeMost takeTop takeTop")),
    case("h-max-on-top", True, [1, 2, 3], each("takeMost top takeTop most 9 takeTop most top 9 takeMost most top")),
    case("h-max-at-bottom", True, [10**9, 5, 4, 3], each("takeMost most takeMost takeMost top most takeTop top 2 most")),
    case("h-gone-then-same", True, [], each("3 5 1 takeMost 5 takeTop top most 5 4 takeTop top takeMost most takeTop takeMost most")),
    case("h-rising", True, list(range(1, 41)), each("takeMost takeTop " * 20 + "most top")),
    case("h-falling", True, list(range(40, 0, -1)), each("takeMost takeTop " * 20 + "most top")),
]
for i, a in enumerate([(0, 40, 3, (5, 1, 2, 1, 2)), (10, 150, 4, (4, 2, 2, 2, 3)), (30, 300, 10**9, (4, 2, 2, 2, 3)), (200, 400, 20, (1, 2, 3, 2, 3)), (0, 500, 100, (4, 1, 2, 2, 3))]):
    tests.append(case(f"h-rand-{i}", True, *rand(rng, *a)))
_, calls = rand(rng, 0, 2000, 9999, (2, 1, 1, 2, 4))
tests.append(case("h-large", True, [rng.randint(1, 9) + 9999 - i for i in range(9990)], calls))
(here / "tests.json").write_text(json.dumps(tests, separators=(",", ":")) + "\n")
print(len(tests), "tests")
