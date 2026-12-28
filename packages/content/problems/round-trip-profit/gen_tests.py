"""Regenerates tests.json deterministically from the Python reference solution, cross-checked
against every loop multiplied out in exact fractions."""
import json, random, importlib.util, pathlib
from fractions import Fraction

here = pathlib.Path(__file__).parent
spec = importlib.util.spec_from_file_location("solution", here / "solution.py")
mod = importlib.util.module_from_spec(spec); spec.loader.exec_module(mod)

def profitable(n, offers):
    """All profitable loops with their gain, each from its smallest currency."""
    out = [[] for _ in range(n)]
    for a, b, give, get in offers: out[a].append((b, Fraction(get, give)))
    found = []
    def walk(path, gain):
        for b, r in out[path[-1]]:
            if b == path[0] and gain * r > 1: found.append((path, gain * r))
            elif b > path[0] and b not in path: walk(path + [b], gain * r)
    for s in range(n): walk([s], Fraction(1))
    return found


def allowed(n, offers):
    found = profitable(n, offers)
    return len(found) <= 1 and all(g >= Fraction(1001, 1000) for _, g in found)


def case(id, hidden, n, offers, explanation=None, planted=None):
    """`planted` is the known answer of a case too large for the exact check."""
    got = mod.Solution().profitableLoop(n, [list(o) for o in offers])
    assert len({(o[0], o[1]) for o in offers}) == len(offers) and all(o[0] != o[1] and 1 <= min(o[2:]) and max(o[2:]) <= 10**6 for o in offers), id
    if planted is None:
        assert allowed(n, offers), id
        assert got == next((p for p, _ in profitable(n, offers)), []), id
    else:
        assert got == planted, id
    t = {"id": id, "hidden": hidden, "ctorArgs": [], "calls": [{"method": "profitableLoop", "args": [n, offers]}], "expected": [got]}
    if explanation: t["explanation"] = explanation
    return t


def small(rng, n, m, top, want):
    pairs = [(a, b) for a in range(n) for b in range(n) if a != b]
    for _ in range(20000):
        offers = [[a, b, rng.randint(1, top), rng.randint(1, top)] for a, b in rng.sample(pairs, m)]
        if allowed(n, offers) and bool(profitable(n, offers)) == want: return n, offers
    raise SystemExit("no case found")


def market(rng, n, m, length):
    """Offers around fair prices that lose at least 0.5%, plus a loop of fair offers that gains 0.2% in all.
    Between two losing offers the loop gives back at most 0.3%, so it is the only profitable one."""
    price = [rng.randint(100, 999) for _ in range(n)]
    loop = rng.sample(range(n), length)
    offers = {}
    if length:
        k = loop.index(min(loop)); loop = loop[k:] + loop[:k]
        bonus = [0] * length
        up, down = rng.sample(range(length), 2)
        bonus[up], bonus[down] = 3, -1
        for i, a in enumerate(loop):
            b = loop[(i + 1) % length]
            offers[a, b] = [a, b, price[b] * 1000, price[a] * (1000 + bonus[i])]
    for _ in range(m * 3):
        if len(offers) >= m: break
        a, b = rng.sample(range(n), 2)
        offers.setdefault((a, b), [a, b, price[b] * 1000, price[a] * (1000 - rng.randint(5, 40))])
    offers = list(offers.values()); rng.shuffle(offers)
    return n, offers, loop


rng = random.Random(11)
tests = [
    case("s1", False, 4, [[0, 1, 2, 3], [1, 0, 3, 2], [1, 3, 5, 4], [3, 0, 1, 1], [2, 0, 1, 9]],
         "10 units of currency 0 become 15, then 12, then 12 units of currency 0 again."),
    case("s2", False, 3, [[0, 1, 1, 10], [1, 2, 1, 10], [0, 2, 1, 500]], "The rates look good, but there is no way back to a currency once it is exchanged."),
    case("s3", False, 5, [[0, 1, 1, 1], [1, 0, 1, 1], [4, 2, 7, 10], [2, 4, 7, 5]],
         "Currencies 0 and 1 only break even. From 2 to 4 and back multiplies by 5/7 * 10/7 = 50/49. The loop is listed from 2, its smaller number."),
    case("h-no-offers", True, 1, []),
    case("h-two-just-enough", True, 2, [[1, 0, 1000, 1001], [0, 1, 1, 1]]),
    case("h-break-even-thirds", True, 6, [[0, 1, 3, 1], [1, 2, 7, 1], [2, 3, 11, 1], [3, 4, 1, 3], [4, 5, 1, 7], [5, 0, 1, 11]]),
    case("h-tail", True, 6, [[0, 1, 1, 1000], [1, 2, 1, 1000], [5, 4, 10, 11], [4, 3, 1, 1], [3, 5, 1, 1], [3, 0, 1, 1000], [5, 1, 1, 900]]),
]
for i, a in enumerate([(4, 6, 5, True), (5, 9, 6, True), (6, 12, 9, True), (6, 12, 9, False), (7, 13, 20, True)]):
    tests.append(case(f"h-rand-{i}", True, *small(rng, *a)))
for i, (n, m, length) in enumerate([(30, 200, 6), (60, 400, 0), (120, 1200, 3), (200, 2000, 9), (200, 2000, 0), (200, 1500, 150)]):
    n, offers, loop = market(rng, n, m, length)
    tests.append(case(f"h-market-{i}", True, n, offers, planted=loop))
ring = [[a, (a + 1) % 200, 1000, 1000 + 2 * (a == 77)] for a in range(200)]
tests.append(case("h-ring", True, 200, ring[::-1], planted=list(range(200))))
(here / "tests.json").write_text(json.dumps(tests, separators=(",", ":")) + "\n")
print(len(tests), "tests")
