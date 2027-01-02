"""Writes tests.json for roll-call-by-runner. The expected values come from the tree itself, without messages, and
solution.py is run through harness.py against them. Run: python3 gen_tests.py"""
import json
import os
import random

here = os.path.dirname(os.path.abspath(__file__))
judged = {}
for name in ("solution.py", "harness.py"):
    exec(open(os.path.join(here, name)).read(), judged)
rng = random.Random(11)


def answer(parents, question):
    if question == "count":
        return str(len(parents))
    text = [""] * len(parents)
    for i in reversed(range(len(parents))):  # children come after their parent
        below = [text[c] for c in range(i + 1, len(parents)) if parents[c] == i]
        text[i] = str(i) + ("(" + ",".join(below) + ")" if below else "")
    return text[0]


def expected(parents, minutes, method, args):
    if method == "rough":
        questions, seed = args
        assert 0 <= seed < 2**31 and len(set(questions)) == len(questions) <= 2
        return sorted(f"{q}: {answer(parents, q)}" for q in questions)
    away = [0] * len(parents)
    for i in range(1, len(parents)):
        away[i] = away[parents[i]] + minutes[i]
    return [f"{args[0]}: {answer(parents, args[0])} at minute {2 * max(away)}", f"{2 * (len(parents) - 1)} texts"]


def case(cid, parents, minutes, calls, explanation=None):
    n = len(parents)
    assert 1 <= n <= 2000 and len(minutes) == n and parents[0] == -1 and minutes[0] == 0
    depth = [0] * n
    for i in range(1, n):
        assert 0 <= parents[i] < i and 1 <= minutes[i] <= 10
        depth[i] = depth[parents[i]] + 1
    assert max(depth) <= 50
    want = [expected(parents, minutes, m, a) for m, a in calls]
    check = judged["RunnerCheck"](parents, minutes)
    got = [getattr(check, m)(*a) for m, a in calls]
    assert got == want, (cid, got, want)
    t = {"id": cid, "hidden": explanation is None, "ctorArgs": [parents, minutes],
         "calls": [{"method": m, "args": a} for m, a in calls], "expected": want}
    if explanation:
        t["explanation"] = explanation
    return t


def tree(n, reach, max_depth=50):
    """Every camp hangs below one of the `reach` camps before it."""
    parents, depth = [-1], [0]
    for i in range(1, n):
        p = rng.randrange(max(0, i - reach), i)
        while depth[p] >= max_depth:
            p = parents[p]
        parents.append(p)
        depth.append(depth[p] + 1)
    return parents, [0] + [rng.randint(1, 10) for _ in range(n - 1)]


for i in range(200):  # the small cases are only checked, not written
    p, m = tree(rng.randint(1, 9), rng.randint(1, 8))
    case("check", p, m, [("calm", ["count"]), ("calm", ["shape"]), ("rough", [["count", "shape"], i])])

BOTH, CALM = ["count", "shape"], [("calm", ["count"]), ("calm", ["shape"])]
family, far = [-1, 0, 0, 1, 1], [0, 4, 9, 3, 1]
tests = [
    case("s1-calm", family, far, CALM,
         "There are 5 camps. Camp 3 is 7 minutes away and camp 2 is 9, so the last text is back at minute 18. Each of the 4 camps below camp 0 receives one text and sends one: 8 texts."),
    case("s2-rough", family, far, [("rough", [["count"], 1]), ("rough", [BOTH, 5])],
         "Runners get lost or deliver twice, but every question is still answered once. How many texts that takes is not checked."),
    case("s3-alone", [-1], [0], CALM,
         "Camp 0 is the only camp. It knows both answers at once and sends nobody."),
    case("pair", [-1, 0], [0, 10], CALM + [("rough", [[q], s]) for s in range(20) for q in BOTH]),
    case("children-answer-in-another-order", [-1, 0, 0, 0, 0], [0, 9, 1, 7, 3], CALM + [("rough", [BOTH, s]) for s in range(12)]),
    case("deepest-chain", list(range(-1, 50)), [0] + [10] * 50, CALM + [("rough", [BOTH[::-1], 77])]),
    case("star", [-1] + [0] * 60, [0] + [1 + i % 10 for i in range(60)], CALM + [("rough", [BOTH, s]) for s in (4, 9)]),
    case("long-and-short-arm", [-1, 0] + list(range(1, 30)) + [0], [0] + [10] * 30 + [1], CALM + [("rough", [BOTH, 8])]),
]
for i, (n, reach) in enumerate([(7, 3), (12, 12), (25, 2), (60, 6), (120, 120)]):
    tests.append(case(f"random-{i}", *tree(n, reach), CALM + [("rough", [rng.sample(BOTH, 2), rng.randrange(10**6)]) for _ in range(3)]))
tests.append(case("large-calm", *tree(2000, 60), CALM))
tests.append(case("large-rough", *tree(300, 9), [("rough", [BOTH, 2026])]))

with open(os.path.join(here, "tests.json"), "w") as f:
    f.write("[\n" + ",\n".join(json.dumps(t) for t in tests) + "\n]\n")
print(len(tests), "tests")
