"""Regenerates tests.json deterministically from the Python reference solution, cross-checked
against trying every cone (small) and making cones from the three fullest tubs (medium)."""
import functools, heapq, itertools, json, random, importlib.util, pathlib

here = pathlib.Path(__file__).parent
spec = importlib.util.spec_from_file_location("solution", here / "solution.py")
mod = importlib.util.module_from_spec(spec); spec.loader.exec_module(mod)


@functools.lru_cache(None)
def every_cone(left):
    best = 0
    for picked in set(itertools.combinations(range(len(left)), 3)):
        if all(left[i] for i in picked):
            rest = tuple(sorted(s - (i in picked) for i, s in enumerate(left)))
            best = max(best, 1 + every_cone(rest))
    return best


def one_by_one(scoops):
    heap, cones = [-s for s in scoops if s], 0
    heapq.heapify(heap)
    while len(heap) >= 3:
        for s in [heapq.heappop(heap) for _ in range(3)]:
            if s < -1: heapq.heappush(heap, s + 1)
        cones += 1
    return cones


def case(id, hidden, scoops, explanation=None):
    assert 1 <= len(scoops) <= 10**5 and all(0 <= s <= 10**9 for s in scoops)
    got = mod.Solution().mostCones(list(scoops))
    if sum(scoops) <= 14: assert got == every_cone(tuple(sorted(scoops))), id
    if sum(scoops) <= 2 * 10**5: assert got == one_by_one(scoops), id
    t = {"id": id, "hidden": hidden, "ctorArgs": [], "calls": [{"method": "mostCones", "args": [scoops]}], "expected": [got]}
    if explanation: t["explanation"] = explanation
    return t


rng = random.Random(459)
for _ in range(600):
    case("small", True, [rng.randint(0, rng.choice([1, 3, 6])) for _ in range(rng.randint(1, 5))])
tests = [
    case("s1", False, [4, 1, 3, 2], "Two cones with flavours 0, 2, 3 and one with 0, 1, 2. Four cones would need 12 scoops."),
    case("s2", False, [9, 2, 3, 1], "Cones 0-1-2, 0-1-2 and 0-2-3. Every cone needs at least two scoops that are not flavour 0, and there are only six of them."),
    case("s3", False, [7, 7], "There is no third flavour."),
    case("h-one-flavour", True, [10**9]),
    case("h-empty-tubs", True, [0, 5, 0, 5, 0]),
    case("h-three-equal", True, [10**9] * 3),
    case("h-two-huge", True, [10**9, 1, 10**9, 2, 0, 4]),
    case("h-one-huge", True, [10**9, 3, 4, 2, 2]),
    case("h-only-total", True, [5, 5, 5, 5]),
    case("h-pairs", True, [1, 1, 2, 2]),
    case("h-ones", True, [1] * 3001),
]
for i, (n, top) in enumerate([(5, 20), (40, 300), (300, 900)]):
    tests.append(case(f"h-rand-{i}", True, [rng.randint(0, top) for _ in range(n)]))
tests.append(case("h-first-limits", True, [1000] + [rng.randint(0, 9) for _ in range(150)]))
tests.append(case("h-skewed", True, [10**9, 999_999_937] + [rng.randint(0, 10**5) for _ in range(5000)]))
tests.append(case("h-large", True, [rng.randint(0, 10**9) for _ in range(12000)]))
(here / "tests.json").write_text(json.dumps(tests, separators=(",", ":")) + "\n")
print(len(tests), "tests")
