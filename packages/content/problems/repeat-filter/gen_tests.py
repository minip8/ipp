"""Regenerates tests.json deterministically from the Python reference solution, cross-checked
against a comparison of all pairs over the whole stream."""
import json, random, importlib.util, pathlib

here = pathlib.Path(__file__).parent
spec = importlib.util.spec_from_file_location("solution", here / "solution.py")
mod = importlib.util.module_from_spec(spec); spec.loader.exec_module(mod)


def brute(window, delay, alerts):
    """Decides each alert from the whole stream, then finds the call after which it is certain."""
    out = [[] for _ in range(len(alerts) + 1)]
    for i, (t, text) in sorted(enumerate(alerts), key=lambda a: (a[1][0], a[0])):
        if any(j != i and s == text and abs(u - t) <= window for j, (u, s) in enumerate(alerts)): continue
        call = next((j for j, (u, _) in enumerate(alerts) if u > t + window + delay), len(alerts))
        out[call].append(text)
    return out


def case(id, hidden, window, delay, alerts, explanation=None):
    latest = 0
    for t, _ in alerts:
        assert t >= latest - delay, id
        latest = max(latest, t)
    o = mod.RepeatFilter(window, delay)
    got = [o.receive(t, s) for t, s in alerts] + [o.close()]
    assert not o.held and not o.by_text and not o.repeated
    if len(alerts) <= 1000: assert got == brute(window, delay, alerts), id
    t = {"id": id, "hidden": hidden, "ctorArgs": [window, delay],
         "calls": [{"method": "receive", "args": [t, s]} for t, s in alerts] + [{"method": "close", "args": []}], "expected": got}
    if explanation: t["explanation"] = explanation
    return t


def rand(rng, n, texts, gap, delay):
    now, out = 0, []
    for _ in range(n):
        now += rng.randint(0, gap)
        out.append((max(0, now - (rng.randint(0, delay) if rng.random() < 0.4 else 0)), rng.choice(texts)))
    return out


rng = random.Random(338)
tests = [
    case("s1", False, 10, 3, [(1, "disk"), (5, "cpu"), (16, "fan"), (14, "cpu"), (40, "disk")],
         "The \"cpu\" alerts at 5 and 14 are 9 seconds apart, so neither is shown. The \"disk\" alerts are 39 seconds apart, so both are."),
    case("s2", False, 5, 0, [(0, "a"), (5, "a"), (10, "a"), (16, "a"), (21, "b"), (22, "b")],
         "The alerts at 0, 5 and 10 are each 5 seconds from another one. The alert at 16 is 6 seconds from the nearest, and is certain once a time greater than 21 is received."),
    case("s3", False, 4, 10, [(20, "a"), (11, "b"), (15, "a"), (10, "a"), (30, "c"), (26, "b")],
         "The \"a\" alerts at 10, 15 and 20 are 5 seconds apart, so all are shown. Until time 30 arrives nothing is certain, as alerts may be 10 seconds late; then those at 10, 11 and 15 are."),
    case("h-one", True, 1, 0, [(0, "x")]),
    case("h-same-time", True, 1, 5, [(9, "x"), (9, "y"), (9, "x"), (9, "z"), (4, "w"), (100, "v")]),
    case("h-late-joins-two", True, 6, 10, [(10, "a"), (20, "a"), (15, "a"), (40, "b"), (60, "b")]),
    case("h-late-before-first", True, 6, 10, [(20, "a"), (15, "a"), (10, "a"), (50, "c"), (43, "c"), (44, "c")]),
    case("h-boundary", True, 10, 5, [(0, "a"), (15, "b"), (10, "c"), (16, "d"), (11, "a"), (30, "c"), (25, "b"), (31, "e")]),
    case("h-dropped-still-counts", True, 3, 0, [(i * 3, "a") for i in range(12)] + [(37, "a"), (41, "a")]),
    case("h-late-is-not-the-clock", True, 5, 20, [(100, "a"), (80, "b"), (81, "c"), (106, "d"), (90, "e"), (125, "f"), (105, "g"), (126, "h")]),
    case("h-far", True, 10**8, 10**8, [(0, "a"), (10**8, "a"), (2 * 10**8, "b"), (2 * 10**8 + 1, "c"), (10**9, "a"), (9 * 10**8, "b")]),
]
letters = [chr(97 + i) for i in range(26)]
for i, (n, k, gap, window, delay) in enumerate([(40, 3, 6, 5, 4), (300, 8, 4, 10, 10), (800, 26, 3, 20, 0), (1000, 26, 5, 12, 60), (1000, 5, 40, 30, 200)]):
    tests.append(case(f"h-rand-{i}", True, window, delay, rand(rng, n, letters[:k], gap, delay)))
words = sorted({"".join(rng.choices(letters, k=4)) for _ in range(900)})
tests.append(case("h-large", True, 400, 300, rand(rng, 2200, words, 3, 300)))
tests.append(case("h-large-one-text", True, 10**6, 1000, rand(rng, 1500, ["same"], 2, 1000)))
(here / "tests.json").write_text(json.dumps(tests, separators=(",", ":")) + "\n")
print(len(tests), "tests")
