"""Regenerates tests.json deterministically from the Python reference solution, cross-checked
against comparing at every position (small cases) and the prefix function of KMP (all cases)."""
import json, random, importlib.util, itertools, pathlib, string

here = pathlib.Path(__file__).parent
spec = importlib.util.spec_from_file_location("solution", here / "solution.py")
mod = importlib.util.module_from_spec(spec); spec.loader.exec_module(mod)


def brute(tune):
    return sum(sum(1 for _ in itertools.takewhile(lambda p: p[0] == p[1], zip(tune, tune[i:]))) for i in range(len(tune)))


def by_borders(tune):
    """Counts each match by its last note: one for every border of every prefix, and the prefix itself."""
    border, ends = [0, 0], [0, 1]
    for c in tune[1:]:
        b = border[-1]
        while b and tune[b] != c: b = border[b]
        b += tune[b] == c
        border.append(b); ends.append(ends[b] + 1)
    return sum(ends)


def case(id, hidden, tune, explanation=None):
    assert 1 <= len(tune) <= 10**5 and set(tune) <= set(string.ascii_lowercase), id
    got = mod.Solution().totalEcho(tune)
    assert got == by_borders(tune), id
    if len(tune) <= 600: assert got == brute(tune), id
    t = {"id": id, "hidden": hidden, "ctorArgs": [], "calls": [{"method": "totalEcho", "args": [tune]}], "expected": [got]}
    if explanation: t["explanation"] = explanation
    return t


def rand(rng, n, letters):
    return "".join(rng.choice(letters) for _ in range(n))


def patched(rng, n, block, changes):
    """A repeated block with a few notes changed."""
    s = list((block * (n // len(block) + 1))[:n])
    for _ in range(changes): s[rng.randrange(n)] = "x"
    return "".join(s)


def fibonacci(n):
    a, b = "b", "a"
    for _ in range(30):
        if len(b) < n: a, b = b, b + a
    return b[:n]


rng = random.Random(89)
for _ in range(4000):
    case("small", True, rand(rng, rng.randint(1, 14), "ab" if rng.random() < 0.7 else "abc"))

tests = [
    case("s1", False, "dadadum", "The echoes are 7, 0, 3, 0, 1, 0 and 0."),
    case("s2", False, "zzzz", "The echoes are 4, 3, 2 and 1: each listener agrees until the tune ends."),
    case("s3", False, "abcab", "Position 0 counts 5 and position 3 counts 2. The others start on a note other than a."),
    case("h-one", True, "q"),
    case("h-no-echo", True, string.ascii_lowercase),
    case("h-echo-past-stretch", True, "aabaabcaabaabaabcaab"),
    case("h-echo-inside-stretch", True, "abacabadabacabacabad"),
    case("h-last-differs", True, "a" * 99 + "b"),
    case("h-first-differs", True, "b" + "a" * 99),
    case("h-rand-two", True, rand(rng, 500, "ab")),
    case("h-rand-uneven", True, rand(rng, 600, "aaaaaaab")),
    case("h-patched", True, patched(rng, 600, "abcabd", 5)),
    case("h-fibonacci", True, fibonacci(25000)),
    case("h-large-patched", True, patched(rng, 25000, "aab", 3)),
    case("h-large-rand", True, rand(rng, 20000, string.ascii_lowercase)),
    case("h-large-one-note", True, "a" * 10**5),
]
(here / "tests.json").write_text(json.dumps(tests, separators=(",", ":")) + "\n")
print(len(tests), "tests")
