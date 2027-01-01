"""Regenerates tests.json deterministically from the Python reference solution, cross-checked
against every run of plays, taking "exactly m" literally."""
import json, random, importlib.util, pathlib
from collections import Counter

here = pathlib.Path(__file__).parent
spec = importlib.util.spec_from_file_location("solution", here / "solution.py")
mod = importlib.util.module_from_spec(spec); spec.loader.exec_module(mod)

def brute(plays):
    m, best = min(plays.count(s) for s in plays), 0
    for a in range(len(plays)):
        seen, top = Counter(), 0
        for b in range(a, len(plays)):
            seen[plays[b]] += 1
            top = max(top, seen[plays[b]])
            if top == m: best = max(best, b - a + 1)
    return best


def case(id, hidden, plays, explanation=None):
    got = mod.Solution().longestStretch(list(plays))
    if len(plays) <= 1000: assert got == brute(plays), id
    t = {"id": id, "hidden": hidden, "ctorArgs": [], "calls": [{"method": "longestStretch", "args": [plays]}], "expected": [got]}
    if explanation: t["explanation"] = explanation
    return t


def log(rng, counts):
    out = [s for s, c in counts.items() for _ in range(c)]
    rng.shuffle(out)
    return out


rng = random.Random(2958)
for _ in range(3000):
    plays = [rng.randint(1, rng.choice([2, 3, 4])) for _ in range(rng.randint(1, 14))]
    assert mod.Solution().longestStretch(plays) == brute(plays), plays

tests = [
    case("s1", False, [8, 8, 3, 8, 5, 3, 5, 8, 3, 5, 5], "Song 3 is the least-played song of the day, with 3 plays. From index 1 to index 9, every song is played 3 times. One more play on either side would be a fourth play of song 8 or song 5."),
    case("s2", False, [4, 4, 6, 4, 9, 6], "Song 9 is played once, so no song may repeat in the run. The last 3 plays are 4, 9 and 6."),
    case("s3", False, [2, 7, 7, 2], "Both songs are played twice over the day, so the whole day is such a run."),
    case("h-one", True, [10**9]),
    case("h-one-song", True, [5] * 30),
    case("h-all-different", True, list(range(50, 0, -1))),
    case("h-once-at-end", True, [1, 1, 1, 1, 2]),
    case("h-once-at-start", True, [2, 1, 1, 1, 1]),
    case("h-blocks", True, [1] * 6 + [2] * 3 + [3] * 5 + [1] * 2 + [2] * 2),
    case("h-rare-outside", True, [1, 2, 3] * 6 + [1] * 9 + [4] * 5),
    case("h-big-ids", True, [10**9, 10**9 - 1, 10**9, 10**9 - 2, 10**9 - 1, 10**9 - 2, 10**9]),
]
for i, (songs, low, high) in enumerate([(4, 3, 8), (10, 5, 9), (30, 10, 40), (3, 200, 330)]):
    tests.append(case(f"h-rand-{i}", True, log(rng, {rng.randint(1, 10**6): rng.randint(low, high) for _ in range(songs)})))
tests.append(case("h-large-half", True, log(rng, {s: 100 if s == 1 else rng.randint(180, 220) for s in range(1, 101)})))
tests.append(case("h-large-two", True, log(rng, {1: 9000, 2: 9500})))
(here / "tests.json").write_text(json.dumps(tests, separators=(",", ":")) + "\n")
print(len(tests), "tests", [t["expected"][0] for t in tests])
