"""Regenerates tests.json deterministically from the Python reference solution, cross-checked
against a longest path over every frame in both ways of hanging it."""
import itertools, json, random, importlib.util, pathlib

here = pathlib.Path(__file__).parent
spec = importlib.util.spec_from_file_location("solution", here / "solution.py")
mod = importlib.util.module_from_spec(spec); spec.loader.exec_module(mod)

def brute(frames):
    # Whatever fits inside a frame has a smaller area, so this order settles the inner ones first.
    hung = sorted({w for a, b in frames for w in ((a, b), (b, a))}, key=lambda f: f[0] * f[1])
    best = {}
    for w, h in hung:
        best[w, h] = 1 + max((n for (x, y), n in best.items() if x < w and y < h), default=0)
    return max(best.values())


def brute_subsets(frames):
    # Every ordered choice of frames, every way of hanging each one.
    for n in range(len(frames), 1, -1):
        for chain in itertools.permutations(frames, n):
            for turns in itertools.product((1, -1), repeat=n):
                hung = [f[::t] for f, t in zip(chain, turns)]
                if all(p[0] < q[0] and p[1] < q[1] for p, q in zip(hung, hung[1:])): return n
    return 1


def case(id, hidden, frames, explanation=None):
    got = mod.Solution().longestNest([list(f) for f in frames])
    if len(frames) <= 400: assert got == brute(frames), id
    t = {"id": id, "hidden": hidden, "ctorArgs": [], "calls": [{"method": "longestNest", "args": [frames]}], "expected": [got]}
    if explanation: t["explanation"] = explanation
    return t


rng = random.Random(351)
def rand(n, top): return [[rng.randint(1, top), rng.randint(1, top)] for _ in range(n)]
def turned(frames): return [f[::rng.choice((1, -1))] for f in frames]
def shuffled(frames): return rng.sample(frames, len(frames))

for _ in range(400):
    fs = rand(rng.randint(1, 4), 5)
    assert mod.Solution().longestNest(fs) == brute(fs) == brute_subsets(fs), fs
for _ in range(3000):
    fs = rand(rng.randint(1, 12), 9)
    assert mod.Solution().longestNest(fs) == brute(fs), fs

tests = [
    case("s1", False, [[9, 4], [3, 8], [2, 3], [5, 5], [10, 6]], "[3, 2], [8, 3], [9, 4], [10, 6] nest, with two frames turned. All five cannot, because [5, 5] and [9, 4] do not fit either way."),
    case("s2", False, [[4, 7], [7, 4], [4, 9], [7, 7]], "The long side of [4, 9] does not fit in [7, 7], and [7, 7] does not fit past its short side. In every other pair, whichever way the frames hang, some side is equal or larger. No two frames nest."),
    case("s3", False, [[1, 6], [7, 2], [3, 8]], "Hang the middle one as [2, 7]: 1 < 2 < 3 and 6 < 7 < 8."),
    case("h-one", True, [[10**9, 1]]),
    case("h-identical", True, [[3, 5], [5, 3]] * 10),
    case("h-squares", True, shuffled([[i, i] for i in range(1, 31)])),
    case("h-same-width", True, [[2, h] for h in range(2, 30)]),
    case("h-same-longer-side", True, turned([[w, 50] for w in range(1, 50)])),
    case("h-crossing", True, turned([[i, 100 - i] for i in range(1, 50)])),
    case("h-all-nest-turned", True, shuffled(turned([[i, 40 + 2 * i] for i in range(1, 41)]))),
    case("h-thin-and-square", True, [[1, 100], [2, 99], [3, 3], [98, 3], [4, 4], [5, 97], [101, 6], [5, 5]]),
]
for i, (n, top) in enumerate([(30, 10), (200, 30), (400, 10**9)]):
    tests.append(case(f"h-rand-{i}", True, rand(n, top)))
tests.append(case("h-large-random", True, rand(5000, 10**6)))
tests.append(case("h-large-nest", True, shuffled(turned([[i, 2 * i + 1] for i in range(1, 7001)]))))
tests.append(case("h-large-ties", True, rand(6000, 100)))
(here / "tests.json").write_text(json.dumps(tests, separators=(",", ":")) + "\n")
print(len(tests), "tests", [t["expected"][0] for t in tests])
