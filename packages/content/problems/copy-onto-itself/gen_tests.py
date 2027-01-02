"""Regenerates tests.json deterministically. C++ only: the expected texts come from Python slices."""
import json, random, string, pathlib

here = pathlib.Path(__file__).parent


def text_call(method, text, to, frm, n):
    assert 1 <= len(text) <= 200 and all(" " <= c <= "~" for c in text)
    assert min(to, frm, n) >= 0 and max(to, frm) + n <= len(text)
    if method == "copy":
        assert n <= abs(to - frm) or n == 0
    return method, [text, to, frm, n], text[:to] + text[frm:frm + n] + text[to + n:]


def returned(to, frm, n):
    assert n <= abs(to - frm) or n == 0
    return "returned", [to, frm, n], [to, to]


def first(method, off, n):
    assert off <= 24 and n <= 72
    return method, [off, n], []


def large(to, frm, n):
    assert n <= 2_000_000
    return "wrongBytesInLargeMove", [to, frm, n], 0


NULL = ("nullAndZero", [], [True, True])


def case(id, calls, explanation=None):
    t = {"id": id, "hidden": explanation is None, "ctorArgs": [],
         "calls": [{"method": m, "args": a} for m, a, _ in calls], "expected": [e for _, _, e in calls]}
    if explanation:
        t["explanation"] = explanation
    return t


def rand(rng, k, method):
    out = []
    while len(out) < k:
        text = "".join(rng.choice(string.ascii_letters + string.digits) for _ in range(rng.randint(1, 200)))
        to, frm = rng.randint(0, len(text)), rng.randint(0, len(text))
        n = len(text) - max(to, frm)
        if method == "copy":
            n = min(n, abs(to - frm))
        out.append(text_call(method, text, to, frm, rng.randint(0, n)))
    return out


rng = random.Random(21)
W = "harbour-light"
tests = [
    case("s1", [text_call("copy", W, 8, 0, 4), returned(8, 0, 4)],
         "The four letters \"harb\" replace \"ligh\". Both functions return the address they copied to, which is position 8."),
    case("s2", [text_call("move", W, 2, 0, 7), text_call("move", W, 0, 2, 7)],
         "The ranges overlap. Each time the seven bytes as they were before the call arrive at the new place: \"harbour\" at 2, and \"rbour-l\" at 0."),
    case("s3", [NULL, text_call("move", W, 5, 5, 8), text_call("copy", W, 0, 13, 0)],
         "Nothing is copied with two null pointers and n = 0. Moving a range onto itself, or 0 bytes, changes nothing."),
    case("h-returns", [returned(0, 5, 5), returned(9, 2, 3), returned(4, 4, 0), returned(1, 0, 1), returned(100, 0, 100)]),
    case("h-by-one", [text_call("move", string.ascii_letters, 1, 0, 51), text_call("move", string.ascii_letters, 0, 1, 51)]),
    case("h-one-byte", [text_call("move", "ab", 0, 1, 1), text_call("move", "ab", 1, 0, 1), text_call("copy", "ab", 0, 1, 1), text_call("move", "a", 0, 0, 1)]),
    case("h-all-copies", [first("firstWrongCopy", 24, 24)]),
    case("h-all-moves-short", [first("firstWrongMove", 24, 24)]),
    case("h-all-moves", [first("firstWrongMove", 17, 72)]),
    case("h-random-copies", rand(rng, 60, "copy")),
    case("h-random-moves", rand(rng, 100, "move")),
    case("h-large-up", [large(3, 0, 2_000_000), large(70_000, 1, 300_000)]),
    case("h-large-down", [large(0, 3, 2_000_000), large(1, 70_000, 300_000)]),
    case("h-large-apart", [large(0, 1_000_001, 1_000_000), large(1_000_001, 0, 1_000_000)]),
]
(here / "tests.json").write_text(json.dumps(tests, separators=(",", ":")) + "\n")
print(len(tests), "tests")
