"""Regenerates tests.json deterministically from the Python reference solution, cross-checked
against trying every choice (few members) and against a matching with augmenting paths."""
import itertools, json, random, importlib.util, pathlib

here = pathlib.Path(__file__).parent
spec = importlib.util.spec_from_file_location("solution", here / "solution.py")
mod = importlib.util.module_from_spec(spec); spec.loader.exec_module(mod)

def try_all(wishes):
    return any(len(set(pick)) == len(pick) for pick in itertools.product(*wishes))


def matching(wishes):
    owner = {}
    def place(i, seen):
        for l in wishes[i]:
            if l not in seen:
                seen.add(l)
                if l not in owner or place(owner[l], seen):
                    owner[l] = i
                    return True
        return False
    return all(place(i, set()) for i in range(len(wishes)))


def solve(lockers, wishes):
    assert all(0 <= x < lockers for w in wishes for x in w)
    got = mod.Solution().everyoneGetsOne(lockers, [list(w) for w in wishes])
    if len(wishes) <= 10: assert got == try_all(wishes), wishes
    if len(wishes) <= 400: assert got == matching(wishes), wishes
    return got


def case(id, hidden, lockers, wishes, want, explanation=None):
    assert solve(lockers, wishes) == want, id
    t = {"id": id, "hidden": hidden, "ctorArgs": [], "calls": [{"method": "everyoneGetsOne", "args": [lockers, wishes]}], "expected": [want]}
    if explanation: t["explanation"] = explanation
    return t


def parts(rng, lockers, sizes, extra, bend=10**9):
    """One connected part per size, with extra[i] members more than a tree needs; each node is tied to
    one of the `bend` nodes before it. Lockers, members and the two wishes are in random order."""
    name = rng.sample(range(lockers), sum(sizes)); wishes, base = [], 0
    for size, more in zip(sizes, extra):
        part = name[base:base + size]; base += size
        wishes += [[part[rng.randint(max(0, i - bend), i - 1)], part[i]] for i in range(1, size)]
        wishes += [[rng.choice(part), rng.choice(part)] for _ in range(more)]
    for w in wishes: rng.shuffle(w)
    rng.shuffle(wishes)
    return wishes


rng = random.Random(53)
for _ in range(3000):
    n = rng.randint(1, 7)
    solve(n, [[rng.randrange(n), rng.randrange(n)] for _ in range(rng.randint(1, 8))])

line = [[i, i + 1] for i in range(3999)]
sizes = [rng.randint(2, 30) for _ in range(20)]
ones = [1] * 20
tests = [
    case("s1", False, 5, [[0, 1], [1, 2], [0, 2], [3, 4]], True, "Members 0 to 3 can take lockers 0, 1, 2 and 3."),
    case("s2", False, 6, [[0, 1], [1, 2], [0, 2], [3, 4], [2, 1]], False, "Members 0, 1, 2 and 4 accept only lockers 0, 1 and 2. That lockers 4 and 5 are left over does not help them."),
    case("s3", False, 3, [[0, 1], [0, 2], [0, 0]], True, "Member 2 accepts only locker 0, so member 0 takes locker 1 and member 1 takes locker 2."),
    case("h-one-locker", True, 1, [[0, 0]], True),
    case("h-one-locker-two-members", True, 1, [[0, 0], [0, 0]], False),
    case("h-same-pair-twice", True, 2, [[0, 1], [1, 0]], True),
    case("h-same-pair-three-times", True, 50, [[7, 9], [9, 7], [7, 9]], False),
    case("h-two-fixed-ends", True, 5, [[0, 0], [0, 1], [1, 2], [2, 3], [3, 4], [4, 4]], False),
    case("h-two-cycles-joined", True, 7, [[0, 1], [1, 2], [2, 0], [3, 4], [4, 5], [5, 3], [2, 3]], False),
    case("h-two-cycles-apart", True, 7, [[0, 1], [1, 2], [2, 0], [3, 4], [4, 5], [5, 3]], True),
    case("h-star", True, 200, [[0, i] for i in range(1, 200)] + [[0, 0]], True),
    case("h-far-apart", True, 10**5, [[0, 99999], [99999, 50000], [50000, 0], [1, 2]], True),
    case("h-parts-one-cycle-each", True, 700, parts(rng, 700, sizes, ones), True),
    case("h-parts-one-crowded", True, 700, parts(rng, 700, sizes, ones[:12] + [2] + [0] * 7), False),
    case("h-long-line-ends-fixed-once", True, 4000, line + [[3999, 3999]], True),
    case("h-large-crowded", True, 10**5, parts(rng, 10**5, [2500, 2000, 40], [0, 2, 0], 3), False),
    case("h-large-fits", True, 7000, parts(rng, 7000, [4000, 1500, 1000, 500], [1, 1, 1, 1], 2), True),
]
(here / "tests.json").write_text(json.dumps(tests, separators=(",", ":")) + "\n")
print(len(tests), "tests")
