"""Regenerates tests.json deterministically from the Python reference solution, cross-checked
against a breadth-first search in the tree that is really built, and for large orders by walking the route."""
import json, random, importlib.util, pathlib
from collections import deque

here = pathlib.Path(__file__).parent
spec = importlib.util.spec_from_file_location("solution", here / "solution.py")
mod = importlib.util.module_from_spec(spec); spec.loader.exec_module(mod)

SIZE = [1, 1]
while len(SIZE) <= 70: SIZE.append(1 + SIZE[-1] + SIZE[-2])


def build(order):
    """chamber -> {move: chamber}"""
    moves = {}
    def dig(k):
        me = len(moves) + 1; moves[me] = {}
        for letter, smaller in (("L", k - 1), ("R", k - 2)) if k >= 2 else ():
            child = dig(smaller); moves[me][letter] = child; moves[child]["U"] = me
        return me
    dig(order)
    return moves


def brute(moves, start):
    way, queue = {start: ""}, deque([start])
    while queue:
        at = queue.popleft()
        for letter, to in moves[at].items():
            if to not in way: way[to] = way[at] + letter; queue.append(to)
    return way


def walk(order, start, route):
    """Where the route ends, from the chain of (number, order) above start."""
    chain = [(1, order)]
    def down(letter):
        t, k = chain[-1]; assert k >= 2
        chain.append((t + 1, k - 1) if letter == "L" else (t + 1 + SIZE[k - 1], k - 2))
    while chain[-1][0] != start:
        t, k = chain[-1]; down("L" if start <= t + SIZE[k - 1] else "R")
    for letter in route:
        if letter == "U": chain.pop()
        else: down(letter)
    return chain[-1][0]


for order in range(13):
    moves = build(order); assert len(moves) == SIZE[order]
    for s in moves if order < 10 else random.Random(order).sample(sorted(moves), 30):
        for g, way in brute(moves, s).items(): assert mod.Solution().route(order, s, g) == way


def case(id, hidden, order, start, goal, explanation=None):
    assert 0 <= order <= 70 and 1 <= start <= SIZE[order] and 1 <= goal <= SIZE[order]
    got = mod.Solution().route(order, start, goal)
    assert walk(order, start, got) == goal and "LU" not in got and "RU" not in got and len(got) < 2 * 70, id
    ups = got.count("U")
    if 0 < ups < len(got):  # the last way up and the first way down must use different tunnels
        assert walk(order, start, got[:ups - 1]) != walk(order, start, got[:ups + 1]), id
    t = {"id": id, "hidden": hidden, "ctorArgs": [], "calls": [{"method": "route", "args": [order, start, goal]}], "expected": [got]}
    if explanation: t["explanation"] = explanation
    return t


rng = random.Random(57)
S = SIZE[70]
tests = [
    case("s1", False, 4, 4, 9, "From 4 up through 3 and 2 to 1, then right to 7 and right again to 9."),
    case("s2", False, 4, 5, 6, "Chamber 2 is above both, so the mole turns there and does not go up to 1."),
    case("s3", False, 5, 1, 9, "Chamber 1 is the top. The left part, of order 4, has the chambers 2 to 10, and 9 is the left chamber below 8."),
    case("h-single", True, 0, 1, 1),
    case("h-order-one", True, 1, 1, 1),
    case("h-order-two", True, 2, 2, 3),
    case("h-only-up", True, 6, 6, 2),
    case("h-same", True, 70, S // 2, S // 2),
    case("h-deepest-to-last", True, 70, 70, S),
    case("h-last-to-deepest", True, 70, S, 70),
    case("h-top-to-last-left", True, 70, 1, 1 + SIZE[69]),
    case("h-edge-of-parts", True, 69, 1 + SIZE[68], 2 + SIZE[68]),
    case("h-neighbours", True, 70, 1 + SIZE[69] - 1, 1 + SIZE[69]),
    case("h-past-32-bits", True, 46, SIZE[46] - 5, 2**31 + 11),
    case("h-close-in-depth", True, 70, 10**14, 10**14 + 1000),
]
for i, order in enumerate([12, 30, 47, 70, 70]):
    tests.append(case(f"h-rand-{i}", True, order, rng.randint(1, SIZE[order]), rng.randint(1, SIZE[order])))
(here / "tests.json").write_text(json.dumps(tests, separators=(",", ":")) + "\n")
print(len(tests), "tests")
