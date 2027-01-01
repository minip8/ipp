"""Regenerates tests.json deterministically from the Python reference solution, cross-checked
against spreading the smallest index along matches until nothing changes, with exact fractions."""
import json, random, importlib.util, pathlib
from fractions import Fraction

here = pathlib.Path(__file__).parent
spec = importlib.util.spec_from_file_location("solution", here / "solution.py")
mod = importlib.util.module_from_spec(spec); spec.loader.exec_module(mod)


def match(a, b, p, q, score, dist):
    a, b = a.split(" "), b.split(" ")
    every = set(a + b)
    both = [w for w in every if w in a and w in b]
    return Fraction(100 * len(both), len(every)) > score and abs(complex(p[0] - q[0], p[1] - q[1])) <= dist + 1e-7


def brute(names, spots, score, dist):
    n = len(names)
    near = [[j for j in range(n) if match(names[i], names[j], spots[i], spots[j], score, dist)] for i in range(n)]
    label = list(range(n))
    for _ in range(n):
        label = [min([label[i]] + [label[j] for j in near[i]]) for i in range(n)]
    return [[i for i in range(n) if label[i] == k] for k in range(n) if k in label]


def case(id, hidden, names, spots, score, dist, explanation=None):
    got = mod.Solution().groupListings(list(names), [list(s) for s in spots], score, dist)
    if len(names) <= 150: assert got == brute(names, spots, score, dist), id
    t = {"id": id, "hidden": hidden, "ctorArgs": [], "calls": [{"method": "groupListings", "args": [names, spots, score, dist]}], "expected": [got]}
    if explanation: t["explanation"] = explanation
    return t


WORDS = "hut lodge pine ridge upper lower old stone lake north eagle bear summit valley refuge camp".split()

def rand(rng, n, words, span, score, dist):
    names = [" ".join(rng.choice(WORDS[:words]) for _ in range(rng.randint(1, 5))) for _ in range(n)]
    return names, [[rng.randint(-span, span), rng.randint(-span, span)] for _ in range(n)], score, dist


rng = random.Random(130)
M = 10**6
tests = [
    case("s1", False, ["pine ridge hut", "ridge hut", "the ridge hut", "pine lodge", "ridge hut"], [[0, 0], [300, 400], [600, 800], [10, 0], [5000, 0]], 60, 500,
         "Listing 1 matches both 0 and 2, so these three are one hut. Listing 3 is close to 0 but the names share only 1 of 4 words. Listing 4 has the same name as 1 but is too far away."),
    case("s2", False, ["bear camp", "old bear", "camp bear"], [[0, 0], [0, 0], [3, 4]], 33, 5,
         "The order of the words does not matter, so listings 0 and 2 score 100, at distance 5. \"old bear\" shares 1 of 3 words with each of the others, and 33.33... is greater than 33."),
    case("s3", False, ["stone hut", "stone", "hut hut stone"], [[7, 7], [7, 7], [7, 8]], 50, 0,
         "Listings 0 and 1 are at the same spot but score exactly 50, which is not greater than 50. Listing 2 has the same words as 0 but is 1 metre away."),
    case("h-one", True, ["lake"], [[-5, 9]], 0, 0),
    case("h-score-edge", True, ["a b c", "a b", "a b c d", "a b c e"], [[0, 0]] * 4, 66, 10),
    case("h-score-edge-2", True, ["a b c", "a b c d", "a b d", "x"], [[0, 0]] * 4, 75, 10),
    case("h-zero-score", True, ["a b c d e", "e f g h i", "i", "j"], [[1, 1]] * 4, 0, 0),
    case("h-distance-edge", True, ["hut"] * 5, [[0, 0], [5, 12], [5, 26], [19, 12], [32, 12]], 99, 13),
    case("h-far", True, ["hut", "hut", "hut", "hut"], [[-M, -M], [M, M], [-M + 46341, -M], [M, 0]], 50, M),
    case("h-wrap", True, ["hut"] * 4, [[0, 0], [65536, 0], [-M, M], [-M + 65536, M - 65536]], 50, 60000),
    case("h-join-late", True, ["hut"] * 6, [[0, 0], [40, 0], [20, 0], [80, 0], [60, 0], [200, 0]], 10, 20),
    case("h-similar-spelling", True, ["ridge", "ridges", "ridge hut", "ridgehut"], [[0, 0]] * 4, 40, 5),
]
for i, (n, w, span, s, d) in enumerate([(12, 4, 10, 50, 7), (40, 6, 40, 40, 14), (90, 10, 300, 30, 75), (150, 16, 1000, 24, 260)]):
    tests.append(case(f"h-rand-{i}", True, *rand(rng, n, w, span, s, d)))
for i in range(600):  # checked against the brute force only
    case(f"check-{i}", True, *rand(rng, rng.randint(1, 14), rng.randint(1, 8), rng.choice([3, 10]), rng.choice([0, 20, 25, 33, 50, 66, 75, 99]), rng.randint(0, 12)))
order = list(range(1000)); rng.shuffle(order)
tests.append(case("h-large-chain", True, ["eagle refuge" if i % 2 else "old eagle refuge" for i in order], [[i * 1000 - 500000, (i * 37) % 50] for i in order], 50, 1001))
tests.append(case("h-large-dense", True, *rand(rng, 1000, 16, 400, 70, 1000)))
tests.append(case("h-large-spread", True, *rand(rng, 1000, 16, M, 35, 90000)))
(here / "tests.json").write_text(json.dumps(tests, separators=(",", ":")) + "\n")
print(len(tests), "tests", [len(t["expected"][0]) for t in tests])
