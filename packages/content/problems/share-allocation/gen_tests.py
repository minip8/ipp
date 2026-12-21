"""Regenerates tests.json deterministically from the Python reference solution, cross-checked
against a literal share-by-share simulation on small inputs."""
import json, random, importlib.util, pathlib

here = pathlib.Path(__file__).parent
spec = importlib.util.spec_from_file_location("solution", here / "solution.py")
mod = importlib.util.module_from_spec(spec); spec.loader.exec_module(mod)


def literal(bids, total):
    got = {b[0]: 0 for b in bids}
    left = total
    for price in sorted({b[2] for b in bids}, reverse=True):
        level = sorted([b for b in bids if b[2] == price], key=lambda b: (b[3], b[0]))
        if left >= sum(b[1] for b in level):
            for b in level: got[b[0]] = b[1]
            left -= sum(b[1] for b in level)
            continue
        while left > 0:
            for b in level:
                if left > 0 and got[b[0]] < b[1]:
                    got[b[0]] += 1; left -= 1
    return sorted(u for u, s in got.items() if s == 0)


def case(id, hidden, bids, total, explanation=None):
    got = mod.Solution().unfilledBidders([list(b) for b in bids], total)
    if total <= 20000:
        assert got == literal(bids, total), id
    t = {"id": id, "hidden": hidden, "ctorArgs": [], "calls": [{"method": "unfilledBidders", "args": [bids, total]}],
         "expected": [got]}
    if explanation: t["explanation"] = explanation
    return t


def rand(rng, n, shares, prices, times, total):
    ids = rng.sample(range(1, 10 * n + 1), n)
    return [[u, rng.randint(1, shares), rng.randint(1, prices), rng.randint(0, times)] for u in ids], total


rng = random.Random(17)
tests = [
    case("s1", False, [[1, 5, 5, 0], [2, 7, 8, 1], [3, 7, 5, 1], [4, 10, 3, 3]], 18, "User 2 is filled; users 1 and 3 share the remaining 11 round-robin; user 4 gets nothing."),
    case("s2", False, [[1, 2, 4, 0], [2, 2, 4, 5], [3, 2, 4, 3]], 2, "Two shares for three bids at one price: the two earliest bids (users 1 and 3) get one each."),
    case("s3", False, [[7, 3, 10, 2], [9, 4, 9, 1]], 3, "User 7 takes exactly all 3 shares, so nothing is left for user 9."),
    case("h-everyone-filled", True, [[1, 1, 1, 0], [2, 1, 2, 0], [3, 1, 3, 0]], 100),
    case("h-tie-timestamp-by-id", True, [[5, 1, 1, 0], [2, 1, 1, 0], [9, 1, 1, 0]], 1),
    case("h-one-bid", True, [[42, 10, 1, 0]], 1),
    case("h-left-equals-count", True, [[1, 9, 5, 0], [2, 9, 5, 1], [3, 9, 5, 2], [4, 1, 1, 0]], 3),
    case("h-huge-demand", True, [[1, 10**9, 7, 0], [2, 10**9, 7, 0], [3, 10**9, 6, 0]], 10**9),
]
for i, args in enumerate([(5, 5, 3, 3, 10), (20, 10, 4, 10, 60), (100, 50, 10, 1000, 2000), (300, 100, 20, 50, 4000)]):
    tests.append(case(f"h-rand-{i}", True, *rand(rng, *args)))
tests.append(case("h-large", True, *rand(rng, 4000, 10**9, 50, 10**9, 10**9)))
tests.append(case("h-large-one-level", True, *rand(rng, 4000, 10**9, 1, 10**9, 2500)))
(here / "tests.json").write_text(json.dumps(tests, separators=(",", ":")) + "\n")
print(len(tests), "tests")
