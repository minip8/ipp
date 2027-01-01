"""Regenerates tests.json deterministically from the Python reference solution, cross-checked
against a scan over every dish ever added, with the time it was added."""
import json, random, importlib.util, pathlib

here = pathlib.Path(__file__).parent
spec = importlib.util.spec_from_file_location("solution", here / "solution.py")
mod = importlib.util.module_from_spec(spec); spec.loader.exec_module(mod)

def brute(calls):
    menu, shown, out = [], -1, []  # menu: (time added, dish)
    for now, (op, *args) in enumerate(calls):
        res = None
        if op == "add" and all(d != args[0] for _, d in menu): menu.append((now, args[0]))
        if op == "remove": menu = [m for m in menu if m[1] != args[0]]
        if op == "next":
            res = -1
            if menu: shown, res = min([m for m in menu if m[0] > shown] or menu)
        out.append(res)
    return out


def case(id, hidden, calls, explanation=None):
    assert 1 <= len(calls) <= 10**5 and all(1 <= d <= 10**9 for _, *a in calls for d in a), id
    o = mod.MenuScreen()
    got = [getattr(o, op)(*args) for op, *args in calls]
    assert got == brute(calls), id
    t = {"id": id, "hidden": hidden, "ctorArgs": [], "calls": [{"method": op, "args": args} for op, *args in calls], "expected": got}
    if explanation: t["explanation"] = explanation
    return t


def ops(text):
    """"+4 -9 n" is add(4), remove(9), next()"""
    return [("next",) if w == "n" else ("add" if w[0] == "+" else "remove", int(w[1:])) for w in text.split()]


def rand(rng, n, dishes, weights):
    return [(op,) if op == "next" else (op, rng.randint(1, dishes)) for op in rng.choices(["add", "remove", "next"], weights, k=n)]


rng = random.Random(41)
tests = [
    case("s1", False, ops("+4 +9 +2 n n -9 n +9 n n"), "As in the example: 9 is removed while it is on the screen, so 2 follows, and 9 comes back behind 2."),
    case("s2", False, ops("n +7 n n +7 +5 n -7 -5 n"), "The first and the last call find an empty menu. Dish 7 alone is shown again and again. Adding it a second time does nothing, so 5 follows it."),
    case("s3", False, ops("+1 +2 +3 n n n -3 +8 n n"), "3 was the last dish on the menu when it was shown and removed. Dish 8 was added after it, so 8 is shown before the screen returns to 1."),
    case("h-readd-current", True, ops("+1 +2 +3 n -1 +1 n n n n")),
    case("h-readd-all", True, ops("+1 +2 +3 n n -1 -2 -3 +3 +2 +1 n n n n")),
    case("h-remove-run", True, ops("+1 +2 +3 +4 +5 +6 n n n -3 -2 -4 n -5 -1 n n")),
    case("h-remove-first", True, ops("+1 +2 +3 n -1 n -2 n n -3 n +3 n")),
    case("h-remove-other", True, ops("+10 +20 +30 n n -10 n n -99 n -30 n n")),
    case("h-empty-then-add", True, ops("-5 n n +1000000000 n -1000000000 n +2 +1 n n n")),
]
for i, a in enumerate([(40, 4, (3, 2, 4)), (150, 6, (3, 3, 4)), (400, 30, (4, 2, 4)), (500, 10, (1, 1, 2)), (600, 10**9, (3, 1, 3))]):
    tests.append(case(f"h-rand-{i}", True, rand(rng, *a)))
order = rng.sample(range(1, 10**6), 750)
tests.append(case("h-few-left", True, [("add", d) for d in order] + [("next",)] * 3 + [("remove", d) for d in order[1:-1]] + [("next",)] * 600))
keep = rng.sample(order[:500], 400)
tests.append(case("h-large", True, [("add", d) for d in order[:500]] + [c for d in keep for c in (("next",), ("remove", d), ("add", d + 1 if d % 2 else d))]))
(here / "tests.json").write_text(json.dumps(tests, separators=(",", ":")) + "\n")
print(len(tests), "tests")
