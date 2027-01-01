"""Regenerates tests.json deterministically from the Python reference solution, cross-checked
against a search over all sequences of moves."""
import heapq, itertools, json, random, importlib.util, pathlib

here = pathlib.Path(__file__).parent
spec = importlib.util.spec_from_file_location("solution", here / "solution.py")
mod = importlib.util.module_from_spec(spec); spec.loader.exec_module(mod)


def brute(boards):
    """Dijkstra over whole fences."""
    n, first = len(boards), tuple(boards)
    cost, heap = {first: 0}, [(0, first)]
    while heap:
        paid, fence = heapq.heappop(heap)
        if paid > cost[fence]: continue
        if len(set(fence)) == 1: return paid
        for i, c in enumerate(fence):
            for price, after in ((i * c, (c,) * i + fence[i:]), ((n - 1 - i) * c, fence[:i] + (c,) * (n - i))):
                if paid + price < cost.get(after, float("inf")):
                    cost[after] = paid + price
                    heapq.heappush(heap, (paid + price, after))


for n in range(1, 7):
    for p in itertools.product((1, 2, 3), repeat=n):
        assert mod.Solution().cheapestPaint(list(p)) == brute(p), p


def case(id, hidden, boards, explanation=None):
    assert 1 <= len(boards) <= 2 * 10**5 and all(1 <= b <= 10**9 for b in boards)
    got = mod.Solution().cheapestPaint(list(boards))
    if len(boards) <= 9: assert got == brute(boards), id
    t = {"id": id, "hidden": hidden, "ctorArgs": [], "calls": [{"method": "cheapestPaint", "args": [boards]}], "expected": [got]}
    if explanation: t["explanation"] = explanation
    return t


def rand(rng, n, low, high, longest):
    out = []
    while len(out) < n: out += [rng.randint(low, high)] * rng.randint(1, longest)
    return out[:n]


rng = random.Random(97)
for _ in range(2000):
    low = rng.choice([1, 5, 20])
    case("fuzz", True, rand(rng, rng.randint(1, 8), low, low + rng.randint(0, 6), 4))

tests = [
    case("s1", False, [4, 4, 3, 4, 4, 4], "Painting the three boards left of board 3 in colour 4 costs 12. Ending with colour 3 costs 15."),
    case("s2", False, [6, 2, 5, 5], "From board 1, paint one board on the left and two on the right in colour 2, for 2 + 4 coins. Keeping the two boards of colour 5 would cost 10."),
    case("s3", False, [8, 8, 8], "All boards already have the same colour."),
    case("h-one", True, [1000000000]),
    case("h-two", True, [9, 4]),
    case("h-run-at-end", True, [7, 3, 5, 5, 5, 5, 5]),
    case("h-run-at-start", True, [5, 5, 5, 5, 5, 3, 7]),
    case("h-same-colour-outside", True, [2, 3, 2, 2, 3, 2, 2, 2, 3]),
    case("h-cheap-single", True, [1, 9, 9, 9, 9, 9]),
    case("h-past-32-bits", True, [10**9, 10**9 - 1] * 10),
    case("h-wraps-32-bits", True, [858993460] * 2 + [900000000] * 4 + [858993460]),
    case("h-all-different", True, rng.sample(range(50, 400), 300)),
    case("h-rand-0", True, rand(rng, 9, 10, 15, 4)),
    case("h-rand-1", True, rand(rng, 100, 20, 40, 15)),
    case("h-rand-2", True, rand(rng, 2000, 900, 1000, 150)),
    case("h-rand-3", True, rand(rng, 3000, 10**9 - 10**6, 10**9, 5)),
    case("h-large", True, [5] * 10 + [3] * 20000 + [2] * 9000 + [3] * 45000 + [1, 4] * 500),
]
(here / "tests.json").write_text(json.dumps(tests, separators=(",", ":")) + "\n")
print(len(tests), "tests")
