"""Regenerates tests.json deterministically from the Python reference solution, cross-checked
against a search over every tunnel that can be reached."""
import itertools, json, random, importlib.util, pathlib
from collections import deque

here = pathlib.Path(__file__).parent
spec = importlib.util.spec_from_file_location("solution", here / "solution.py")
mod = importlib.util.module_from_spec(spec); spec.loader.exec_module(mod)

def reachable(before):
    seen, todo = {before}, deque([before])
    while todo:
        s = todo.popleft()
        for i in range(len(s) - 1):
            pair = {"R.": ".R", ".L": "L."}.get(s[i:i + 2])
            if pair:
                t = s[:i] + pair + s[i + 2:]
                if t not in seen:
                    seen.add(t); todo.append(t)
    return seen


def case(id, hidden, before, after, explanation=None):
    assert len(before) == len(after), id
    got = mod.Solution().canReach(before, after)
    if len(before) <= 16: assert got == (after in reachable(before)), id
    t = {"id": id, "hidden": hidden, "ctorArgs": [], "calls": [{"method": "canReach", "args": [before, after]}], "expected": [got]}
    if explanation: t["explanation"] = explanation
    return t


def roll(rng, s, share):
    """A reachable tunnel: every cart in turn rolls a random part of the way that is free."""
    s = list(s)
    carts = [i for i, c in enumerate(s) if c != "."]
    for kind, step, order in (("L", -1, carts), ("R", 1, carts[::-1])):
        for i in order:
            if s[i] != kind: continue
            j = i
            for _ in range(rng.randint(0, share)):
                if not 0 <= j + step < len(s) or s[j + step] != ".": break
                j += step
            s[i] = "."; s[j] = kind
    return "".join(s)


def tunnel(rng, n, letters):
    return "".join(rng.choice(letters) for _ in range(n))


def nudge(s, kind, step, near):
    """Moves the first cart of the kind at or after `near` with room one place against its direction."""
    for i in range(near, len(s) - 1):
        if s[i] == kind and s[i + step] == ".":
            t = list(s); t[i], t[i + step] = ".", kind
            return "".join(t)
    raise ValueError("no cart to move")


for n in range(1, 7):
    words = ["".join(w) for w in itertools.product("LR.", repeat=n)]
    for before in words:
        seen = reachable(before)
        for after in words:
            assert mod.Solution().canReach(before, after) == (after in seen), (before, after)

rng = random.Random(13)
tests = [
    case("s1", False, "R..L.", ".RL..", "The R rolls right once and the L rolls left once."),
    case("s2", False, ".L.R.", "..LR.", "The L would have to roll to the right."),
    case("s3", False, "R.L", "L.R", "The two carts would have to pass each other."),
    case("h-empty", True, "....", "...."),
    case("h-no-move", True, "RLLR", "RLLR"),
    case("h-cart-vanishes", True, "R.L.", "R..."),
    case("h-cart-appears", True, ".R..", ".R.L"),
    case("h-run", True, "RRR....LLL", "..RRRLLL.."),
    case("h-apart", True, "....LR....", "L........R"),
    case("h-swapped-kinds", True, ".LLR.R", "LL.R.L"),
    case("h-r-back", True, "..R.R.L..", ".R...RL.."),
]
small = tunnel(rng, 16, "LR...")
tests.append(case("h-rand-true", True, small, roll(rng, small, 4)))
for i, n in enumerate([200, 1000]):
    a = tunnel(rng, n, "LR...")
    b = roll(rng, a, 6)
    tests.append(case(f"h-rolled-{i}", True, a, b))
    tests.append(case(f"h-rolled-back-{i}", True, b, a))
a = tunnel(rng, 40000, "LR..")
b = roll(rng, a, 10)
tests.append(case("h-large-true", True, a, b))
tests.append(case("h-large-late-l", True, a, nudge(a, "L", 1, 39900)))
tests.append(case("h-large-late-r", True, a, nudge(a, "R", -1, 39900)))
tests.append(case("h-large-far", True, "R" * 20000 + "." * 20000, "." * 20000 + "R" * 20000))
assert [t["expected"][0] for t in tests[-4:]] == [True, False, False, True]
(here / "tests.json").write_text(json.dumps(tests, separators=(",", ":")) + "\n")
print(len(tests), "tests,", sum(t["expected"][0] for t in tests), "true")
