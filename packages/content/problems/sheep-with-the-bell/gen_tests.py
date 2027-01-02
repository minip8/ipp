"""Writes tests.json for sheep-with-the-bell. The expected answer is the post itself. Also plays solution.py against the
harness for every post of many fences, and checks that it needs at most floor(log2(n + 1)) + 1 calls, that no method
can always do with fewer, and how far from the fence it walks."""
import json, pathlib, random

here = pathlib.Path(__file__).parent
ns = {}
exec(compile((here / "solution.py").read_text() + "\n" + (here / "harness.py").read_text(), "judged", "exec"), ns)
log2 = lambda m: m.bit_length() - 1


def play(n, post):
    fog, farthest = ns["_IppFog"](n, post), 0
    def listen(x):
        nonlocal farthest
        farthest = max(farthest, -x, x - n)
        return fog.listen(x)
    assert ns["Solution"]().findSheep(n, listen) == post
    return fog.calls, farthest


for n in [*range(1, 300), 1000, 1023, 1024, 4095, 4096]:
    calls = [play(n, post) for post in range(n + 1)]
    assert max(c for c, _ in calls) == log2(n + 1) + 1 and max(f for _, f in calls) <= n
# The first call tells nothing. After it, an answer of "same" leaves one post, so q more calls can tell apart at most
# t(q) = 2 t(q - 1) + 1 posts.
t = [1]
for q in range(1, 31): t.append(2 * t[-1] + 1)
for n in [*range(1, 5000), 10**9]: assert next(q for q, posts in enumerate(t) if posts >= n + 1) == log2(n + 1)


def case(id, n, sheep, explanation=None):
    assert 1 <= n <= 10**9 and all(0 <= s <= n for s in sheep)
    for s in sheep[:300]: assert play(n, s)[0] <= log2(n + 1) + 1
    t = {"id": id, "hidden": explanation is None, "ctorArgs": [], "calls": [{"method": "findSheep", "args": [n, sheep]}], "expected": [sheep]}
    if explanation: t["explanation"] = explanation
    return t


rng = random.Random(264)
every = lambda n: (n, list(range(n + 1)))
far = lambda n, k: (n, sorted({0, 1, n // 2 - 1, n // 2, n // 2 + 1, n - 1, n, *(rng.randint(0, n) for _ in range(k))}))
tests = [
    case("s1", 10, [7], "One search, with the sheep at post 7. At most 6 calls are allowed."),
    case("s2", 2, [0, 1, 2], "Three searches on a fence with three posts, with the sheep at each of them in turn. At most 4 calls each."),
    case("s3", 1000, [0, 500, 1000, 617], "Four searches, with at most 12 calls each."),
    case("h-two-posts", *every(1)),
    *(case(f"h-every-{n}", *every(n)) for n in (3, 4, 6, 7, 8, 31, 100, 1000, 1023, 1024)),
    case("h-power", *far(2**29 - 1, 150)),
    case("h-power-more", *far(2**29, 150)),
    case("h-large", *far(10**9, 400)),
]
(here / "tests.json").write_text(json.dumps(tests, separators=(",", ":")) + "\n")
print(len(tests), "tests")
