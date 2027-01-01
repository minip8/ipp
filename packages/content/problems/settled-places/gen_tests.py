"""Regenerates tests.json deterministically from the Python reference solution, cross-checked
against trying every order of the players."""
import json, random, importlib.util, itertools, pathlib

here = pathlib.Path(__file__).parent
spec = importlib.util.spec_from_file_location("solution", here / "solution.py")
mod = importlib.util.module_from_spec(spec); spec.loader.exec_module(mod)

def brute(n, results):
    seen = [set() for _ in range(n)]
    for place in itertools.permutations(range(1, n + 1)):
        if all(place[w] < place[l] for w, l in results):
            for p in range(n): seen[p].add(place[p])
    return [min(s) if len(s) == 1 else 0 for s in seen]


def solve(n, results):
    got = mod.Solution().settledPlaces(n, [list(r) for r in results])
    if n <= 6: assert got == brute(n, results), (n, results)
    return got


def case(id, hidden, n, results, explanation=None):
    t = {"id": id, "hidden": hidden, "ctorArgs": [], "calls": [{"method": "settledPlaces", "args": [n, results]}], "expected": [solve(n, results)]}
    if explanation: t["explanation"] = explanation
    return t


def rand(rng, n, m, reach):
    """m results between players at most `reach` places apart."""
    order = rng.sample(range(n), n)
    out = []
    for _ in range(m):
        i = rng.randrange(n - 1)
        out.append([order[i], order[rng.randint(i + 1, min(n - 1, i + reach))]])
    return out


def blocks(rng, n, gaps):
    """A full chain, except that the players at places i and i + 1 never met for i in gaps."""
    order = rng.sample(range(n), n)
    out = [[order[i], order[i + 1]] for i in range(n - 1) if i not in gaps]
    for i in gaps:
        if i: out.append([order[i - 1], order[i + 1]])
        if i + 2 < n: out.append([order[i], order[i + 2]])
    rng.shuffle(out)
    return out


rng = random.Random(316)
# every set of results for up to four players that agrees with the order 0, 1, 2, 3, and random ones beyond
for n in range(1, 5):
    pairs = list(itertools.combinations(range(n), 2))
    for bits in range(1 << len(pairs)):
        solve(n, [list(p) for i, p in enumerate(pairs) if bits >> i & 1])
for _ in range(400):
    n = rng.randint(2, 6)
    solve(n, rand(rng, n, rng.randint(0, 12), rng.randint(1, n)))

star = [[i, 250] for i in range(250)] + [[250, i] for i in range(251, 500)]
tests = [
    case("s1", False, 5, [[3, 0], [0, 4], [0, 1], [4, 2], [1, 2]], "Player 3 is first, 0 second and 2 last. Players 1 and 4 could be third and fourth either way round."),
    case("s2", False, 4, [[2, 1], [1, 3]], "Player 0 never played and could be anywhere, which also leaves the places of the other three open."),
    case("s3", False, 3, [[1, 2], [2, 0], [1, 0]], "The only order that agrees with the results is 1, 2, 0."),
    case("h-one", True, 1, []),
    case("h-no-results", True, 6, []),
    case("h-repeated", True, 3, [[2, 0], [2, 0], [2, 0], [2, 1]]),
    case("h-two-routes", True, 6, [[0, 1], [0, 2], [1, 3], [2, 3], [3, 4], [0, 4]]),
    case("h-middle-only", True, 5, [[4, 2], [0, 2], [2, 1], [2, 3]]),
    case("h-rand-small", True, 6, rand(rng, 6, 9, 3)),
    case("h-rand-sparse", True, 60, rand(rng, 60, 150, 8)),
    case("h-rand-near", True, 60, rand(rng, 60, 220, 3)),
    case("h-gaps", True, 100, blocks(rng, 100, {0, 20, 50, 70, 98})),
    case("h-star", True, 500, star),
    case("h-long-chain", True, 500, blocks(rng, 500, {123, 300})),
    case("h-large", True, 500, rand(rng, 500, 5000, 6)),
    case("h-large-wide", True, 500, rand(rng, 500, 5000, 60)),
]
(here / "tests.json").write_text(json.dumps(tests, separators=(",", ":")) + "\n")
print(len(tests), "tests", [sum(map(bool, t["expected"][0])) for t in tests])
