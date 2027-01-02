"""Writes tests.json for paid-by-the-number. The expected weight comes from sorting everything in one place, and
solution.py is run through harness.py against it. Run: python3 gen_tests.py"""
import json
import os
import random

here = os.path.dirname(os.path.abspath(__file__))
judged = {}
for name in ("solution.py", "harness.py"):
    exec(open(os.path.join(here, name)).read(), judged)
rng = random.Random(5)
BIG = 10**9


def case(cid, weights, explanation=None):
    together = sorted(w for shed in weights for w in shed)
    assert 1 <= len(weights) <= 50 and 1 <= len(together) <= 2 * 10**4
    assert -BIG <= together[0] and together[-1] <= BIG
    seed = rng.randrange(10**6)
    want = [together[(len(together) + 1) // 2 - 1]]
    got = judged["TelegramCheck"]().middleWeight(weights, seed)
    assert got == want, (cid, got, want)
    t = {"id": cid, "hidden": explanation is None, "ctorArgs": [],
         "calls": [{"method": "middleWeight", "args": [weights, seed]}], "expected": [want]}
    if explanation:
        t["explanation"] = explanation
    return t


def spread(values, sheds):
    """Gives every value to a random shed."""
    out = [[] for _ in range(sheds)]
    for v in values:
        out[rng.randrange(sheds)].append(v)
    return out


def some(n, low, high):
    return [rng.randint(low, high) for _ in range(n)]


for _ in range(300):  # the small cases are only checked, not written
    high = rng.choice([1, 5, BIG])
    case("check", spread(some(rng.randint(1, 9), -high, high), rng.randint(1, 5)))

tests = [
    case("s1-four-sheds", [[310, 120], [500], [], [90, 120, 700]],
         "Sorted: 90, 120, 120, 310, 500, 700. With six weights the middle one is at position 3, which is 120."),
    case("s2-odd", [[40, 10], [30, 20, 50]],
         "Sorted: 10, 20, 30, 40, 50. The middle one is at position 3, which is 30."),
    case("s3-below-zero", [[-7], [-4, 2], [-9]],
         "Sorted: -9, -7, -4, 2. With four weights the middle one is at position 2, which is -7."),
    case("one-weight-elsewhere", [[], [], [-17], []]),
    case("one-shed", [[5, 3, 9, 3]]),
    case("two-ends", [[BIG], [-BIG]]),
    case("only-highest", [[BIG] * 3, [BIG]]),
    case("only-lowest", [[-BIG], [-BIG] * 4]),
    case("all-equal", [[7] * 400 for _ in range(10)]),
    case("next-to-each-other", [[-1, -3], [-2, -4]]),
    case("first-shed-empty", [[]] + spread(some(900, -50, 50), 4)),
    case("fifty-sheds", spread(some(1500, -BIG, BIG), 50)),
    case("one-full-shed", [[], some(2500, 1, 3000), [1], [3000], []]),
    case("two-groups", [[-BIG + i for i in range(1200)], [BIG - i for i in range(1201)], [0]]),
    case("sheds-in-order", [[1000 * s + i for i in range(700)] for s in range(8)]),
    case("large", spread(some(12000, -BIG, BIG), 10)),
    case("large-few-values", spread(some(8000, -3, 4), 20)),
]
with open(os.path.join(here, "tests.json"), "w") as f:
    f.write("[\n" + ",\n".join(json.dumps(t, separators=(",", ":")) for t in tests) + "\n]\n")
print(len(tests), "tests")
