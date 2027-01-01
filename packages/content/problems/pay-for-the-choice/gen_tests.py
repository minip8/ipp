"""Regenerates tests.json deterministically from the Python reference solution, cross-checked
against selling one pumpkin at a time, and on tiny inputs against every choice of crates."""
import functools, heapq, json, random, importlib.util, pathlib

here = pathlib.Path(__file__).parent
spec = importlib.util.spec_from_file_location("solution", here / "solution.py")
mod = importlib.util.module_from_spec(spec); spec.loader.exec_module(mod)


@functools.lru_cache(None)
def every_choice(crates, buyers):
    if buyers == 0 or not any(crates): return 0
    return max(c + every_choice(crates[:i] + (c - 1,) + crates[i + 1:], buyers - 1) for i, c in enumerate(crates) if c)


def one_by_one(crates, buyers):
    heap, coins = [-c for c in crates], 0
    heapq.heapify(heap)
    for _ in range(min(buyers, sum(crates))):
        c = -heap[0]
        coins += c
        heapq.heapreplace(heap, 1 - c)
    return coins


def case(id, hidden, crates, buyers, explanation=None):
    assert 1 <= len(crates) <= 10**5 and all(0 <= c <= 10**6 for c in crates) and 1 <= buyers <= 10**9
    got = mod.Solution().mostCoins(list(crates), buyers)
    if len(crates) <= 4 and sum(crates) <= 20: assert got == every_choice(tuple(crates), buyers), id
    if min(buyers, sum(crates)) <= 2 * 10**5: assert got == one_by_one(crates, buyers), id
    t = {"id": id, "hidden": hidden, "ctorArgs": [], "calls": [{"method": "mostCoins", "args": [crates, buyers]}], "expected": [got]}
    if explanation: t["explanation"] = explanation
    return t


rng = random.Random(503)
for _ in range(500):
    case("small", True, [rng.randint(0, 5) for _ in range(rng.randint(1, 4))], rng.randint(1, 22))
tests = [
    case("s1", False, [3, 6, 5], 5, "6 + 5 + 5 + 4 + 4, as in the table."),
    case("s2", False, [2, 0, 1], 10, "The three pumpkins bring 2 + 1 + 1. The other seven people find only empty crates."),
    case("s3", False, [4, 4, 4], 4, "Every crate sells one pumpkin for 4 coins, and one of them sells a second for 3."),
    case("h-empty", True, [0, 0], 5),
    case("h-one-buyer", True, [7, 9, 8], 1),
    case("h-one-crate", True, [10**6], 999_999),
    case("h-exactly-all", True, [5, 3, 3], 11),
    case("h-end-of-level", True, [9, 7, 7, 2], 8),
    case("h-stop-at-next-crate", True, [9, 7, 7, 2], 2),
    case("h-most-coins", True, [10**6] * 2000, 10**9),
]
for i, (n, top, buyers) in enumerate([(6, 30, 50), (50, 200, 1700), (400, 1000, 150_000), (300, 50, 10**9)]):
    tests.append(case(f"h-rand-{i}", True, [rng.randint(0, top) for _ in range(n)], buyers))
tests.append(case("h-one-high", True, [10**6] + [rng.randint(0, 2000) for _ in range(3000)], 1_800_003))
tests.append(case("h-large", True, [rng.randint(0, 10**6) for _ in range(18000)], 999_999_937))
(here / "tests.json").write_text(json.dumps(tests, separators=(",", ":")) + "\n")
print(len(tests), "tests")
