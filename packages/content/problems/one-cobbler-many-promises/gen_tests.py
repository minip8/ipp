"""Regenerates tests.json deterministically from the Python reference solution, cross-checked
against every possible order on small inputs and, for mostOnTime, against a table of the least
work per number of repairs on medium ones."""
import json, random, importlib.util, itertools, pathlib

here = pathlib.Path(__file__).parent
spec = importlib.util.spec_from_file_location("solution", here / "solution.py")
mod = importlib.util.module_from_spec(spec); spec.loader.exec_module(mod)

QUESTIONS = ["allOnTime", "worstDelay", "mostOnTime"]


def brute(repairs):
    everything, delay, most = False, None, 0
    for order in itertools.permutations(repairs):
        ends = list(itertools.accumulate(r[0] for r in order))
        late = [max(0, e - r[1]) for e, r in zip(ends, order)]
        everything |= not any(late)
        delay = max(late) if delay is None else min(delay, max(late))
        most = max(most, late.count(0))
    return [everything, delay, most]


def table(repairs):
    least = [0]
    for minutes, promised in sorted(repairs, key=lambda r: r[1]):
        least.append(float("inf"))
        for k in range(len(least) - 1, 0, -1):
            if least[k - 1] + minutes <= promised: least[k] = min(least[k], least[k - 1] + minutes)
    return max(k for k, work in enumerate(least) if work < float("inf"))


def case(id, hidden, repairs, explanation=None, ask=QUESTIONS):
    assert 1 <= len(repairs) <= 10**5 and all(len(r) == 2 and 1 <= min(r) and max(r) <= 10**9 for r in repairs), id
    bench = mod.Workbench([list(r) for r in repairs])
    answers = {q: getattr(bench, q)() for q in QUESTIONS}
    if len(repairs) <= 7: assert list(answers.values()) == brute(repairs), id
    if len(repairs) <= 600: assert answers["mostOnTime"] == table(repairs), id
    t = {"id": id, "hidden": hidden, "ctorArgs": [repairs], "calls": [{"method": q, "args": []} for q in ask], "expected": [answers[q] for q in ask]}
    if explanation: t["explanation"] = explanation
    return t


def rand(rng, n, longest, load):
    """Promises spread over `load` percent of the total work."""
    minutes = [rng.randint(1, longest) for _ in range(n)]
    last = max(1, sum(minutes) * load // 100)
    return [[m, rng.randint(1, last)] for m in minutes]


def kept(rng, n, longest, slack):
    """An order that keeps every promise, each with up to `slack` minutes to spare, shuffled."""
    out, now = [], 0
    for _ in range(n):
        m = rng.randint(1, longest); now += m
        out.append([m, now + rng.randint(0, slack)])
    rng.shuffle(out)
    return out


rng = random.Random(436)
for _ in range(1500):  # many small inputs, not stored
    n = rng.randint(1, 6)
    case("check", True, rand(rng, n, rng.choice([2, 5, 12]), rng.choice([40, 80, 120, 170])))
    case("check", True, kept(rng, n, 6, rng.choice([0, 3])))

BIG = 10**9
barely = kept(rng, 300, 50, 0)
broken = [list(r) for r in barely]
broken[max(range(300), key=lambda i: broken[i][1])][1] -= 1
tests = [
    case("s1", False, [[4, 9], [3, 4], [5, 8]],
         "The order 1, 2, 0 is done at minutes 3, 8 and 12. Two repairs are on time and repair 0 is 3 minutes late."),
    case("s2", False, [[2, 9], [3, 3], [4, 7]], "In the order 1, 2, 0 the repairs are done at minutes 3, 7 and 9, each exactly when promised."),
    case("s3", False, [[10, 11], [2, 12], [2, 13], [3, 14]],
         "All the work takes 17 minutes and the last promise is for minute 14, so some repair is at least 3 minutes late, and the order of the list reaches that. Without the long repair the other three are done by minute 7."),
    case("h-one-on-time", True, [[5, 5]]),
    case("h-one-late", True, [[5, 4]]),
    case("h-none-possible", True, [[9, 1], [8, 2], [7, 3]], ask=QUESTIONS[::-1]),
    case("h-same-promise", True, [[3, 10], [4, 10], [2, 10], [5, 10], [1, 10]]),
    case("h-slack-order", True, [[1, 2], [10, 10]]),
    case("h-drop-an-old-one", True, [[6, 6], [2, 7], [2, 8], [5, 13], [3, 13]], ask=["mostOnTime", "worstDelay", "mostOnTime", "allOnTime"]),
    case("h-overflow", True, [[BIG, BIG]] * 50),
    case("h-barely", True, barely),
    case("h-barely-not", True, broken),
    case("h-rand-small", True, rand(rng, 7, 9, 90)),
    case("h-rand-tight", True, rand(rng, 200, 40, 60)),
    case("h-rand-loose", True, rand(rng, 500, 1000, 180)),
    case("h-rand-hopeless", True, rand(rng, 300, 100000, 5)),
    case("h-large-kept", True, kept(rng, 3000, 300, 2000)),
    case("h-large", True, rand(rng, 7500, 9999, 80)),
]
(here / "tests.json").write_text(json.dumps(tests, separators=(",", ":")) + "\n")
print(len(tests), "tests")
