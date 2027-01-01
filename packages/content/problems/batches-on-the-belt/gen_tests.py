"""Regenerates tests.json. The answer is the number of batches the belt was built from; the
reference solution runs through the harness to check it, and so do two other approaches, so that
the limit on reads allows them. A scan must break the limit on every long belt."""
import json, random, pathlib

here = pathlib.Path(__file__).parent
env = {}
exec((here / "solution.py").read_text() + "\n" + (here / "harness.py").read_text(), env)


class Search:
    """One binary search over the rest of the belt per batch."""
    def countBatches(self, n, read):
        count = at = 0
        while at < n:
            count, number, lo, hi = count + 1, read(at), at + 1, n
            while lo < hi:
                mid = (lo + hi) // 2
                if read(mid) == number: lo = mid + 1
                else: hi = mid
            at = lo
        return count


class Halves:
    """Divide and conquer, reading both ends of every part again."""
    def countBatches(self, n, read):
        def changes(lo, hi, a, b):
            if a == b or hi - lo == 1: return int(a != b)
            mid = (lo + hi) // 2
            m = read(mid)
            return changes(lo, mid, a, m) + changes(mid, hi, m, b)
        return 1 + changes(0, n - 1, read(0), read(n - 1))


class Scan:
    def countBatches(self, n, read):
        return 1 + sum(read(i) != read(i - 1) for i in range(1, n))


def run(solution, batches):
    env["Solution"] = solution
    return env["BatchesCheck"]().countBatches(batches)


reference = env["Solution"]


def case(id, hidden, batches, explanation=None, long=False):
    numbers, n = [b[0] for b in batches], sum(b[1] for b in batches)
    assert numbers == sorted(set(numbers)) and all(b[1] > 0 for b in batches) and n <= 10**9 and len(batches) <= 1000, id
    for solution in (reference, Search, Halves): assert run(solution, batches) == len(batches), (id, solution)
    if long:
        try: run(Scan, batches)
        except RuntimeError: pass
        else: raise AssertionError(id)
    t = {"id": id, "hidden": hidden, "ctorArgs": [], "calls": [{"method": "countBatches", "args": [batches]}], "expected": [len(batches)]}
    if explanation: t["explanation"] = explanation
    return t


def rand(rng, k, n, spread=10**9):
    """k batches that fill exactly n jars, cut at random places."""
    cuts = [0] + sorted(rng.sample(range(1, n), k - 1)) + [n]
    return [[v, b - a] for v, a, b in zip(sorted(rng.sample(range(-spread, spread + 1), k)), cuts, cuts[1:])]


rng = random.Random(397)
tests = [
    case("s1", False, [[12, 4], [15, 1], [31, 3]], "The jars are 12 12 12 12 15 31 31 31: batches 12, 15 and 31."),
    case("s2", False, [[7, 1000000]], "A million jars, all from batch 7. The limit here is 43 reads.", long=True),
    case("s3", False, [[-3, 1], [-2, 1], [0, 1], [5, 2]], "The jars are -3 -2 0 5 5. Only the last two come from the same batch."),
    case("h-one-jar", True, [[0, 1]]),
    case("h-two-same", True, [[-1, 2]]),
    case("h-two-different", True, [[-1, 1], [0, 1]]),
    case("h-all-different", True, [[3 * i - 1500, 1] for i in range(1000)]),
    case("h-longest-belt", True, [[10**9, 10**9]], long=True),
    case("h-one-at-the-end", True, [[-10**9, 10**9 - 1], [10**9, 1]], long=True),
    case("h-one-at-the-front", True, [[4, 1], [5, 10**9 - 1]], long=True),
    case("h-short-between-long", True, [[1, 400000000], [2, 1], [3, 1], [4, 2], [5, 500000000], [6, 1]], long=True),
    case("h-powers-of-two", True, [[i, 2**i] for i in range(29)], long=True),
    case("h-powers-minus-one", True, [[i, 2**i - 1] for i in range(28, 0, -1)][::-1], long=True),
]
for i, (k, n, spread) in enumerate([(3, 10, 5), (12, 40, 20), (50, 100000, 100), (7, 10**8 + 7, 10**9), (200, 10**9, 10**9)]):
    tests.append(case(f"h-rand-{i}", True, rand(rng, k, n, spread), long=n > 1000))
tests.append(case("h-large", True, rand(rng, 1000, 10**9), long=True))
short = [[v, 1] for v in range(-999, 0)] + [[1, 10**9 - 999]]
tests.append(case("h-large-short-then-long", True, short, long=True))
(here / "tests.json").write_text(json.dumps(tests, separators=(",", ":")) + "\n")
print(len(tests), "tests")
