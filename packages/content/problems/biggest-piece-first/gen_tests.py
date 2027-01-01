"""Regenerates tests.json deterministically from the Python reference solution, cross-checked
against trying every piece, longest first, at every position."""
import json, random, importlib.util, pathlib

here = pathlib.Path(__file__).parent
spec = importlib.util.spec_from_file_location("solution", here / "solution.py")
mod = importlib.util.module_from_spec(spec); spec.loader.exec_module(mod)


def brute(pieces, text):
    order, out = sorted(range(len(pieces)), key=lambda i: -len(pieces[i])), []
    while text:
        hit = next((i for i in order if text.startswith(pieces[i])), -1)
        out.append(hit)
        text = text[len(pieces[hit]) if hit >= 0 else 1:]
    return out


def case(id, hidden, pieces, text, explanation=None):
    got = mod.Solution().encode(list(pieces), text)
    if len(pieces) * len(text) <= 10**6: assert got == brute(pieces, text), id
    t = {"id": id, "hidden": hidden, "ctorArgs": [], "calls": [{"method": "encode", "args": [pieces, text]}], "expected": [got]}
    if explanation: t["explanation"] = explanation
    return t


def rand(rng, letters, count, longest, n):
    """Pieces often extend an earlier piece, and the text is made of whole and broken-off pieces."""
    pieces = []
    for _ in range(count):
        start = rng.choice(pieces) if pieces and rng.random() < 0.5 else ""
        more = "".join(rng.choice(letters) for _ in range(rng.randint(1, longest)))
        pieces.append((start + more)[:longest])
    pieces = list(dict.fromkeys(pieces))
    rng.shuffle(pieces)
    parts, size = [], 0
    for _ in range(n):
        if size >= n: break
        p = rng.choice(pieces)
        if rng.random() < 0.3: p = p[:rng.randint(1, len(p))]
        if rng.random() < 0.05: p += rng.choice(letters)
        parts.append(p); size += len(p)
    return pieces, "".join(parts)[:n]


rng = random.Random(8)
AZ = "abcdefghijklmnopqrstuvwxyz "
tests = [
    case("s1", False, ["sun", "sunflow", "flower", "s", "er"], "sunflowers", "sunflow is longer than sun, so it is taken. The rest, ers, is cut into er and s."),
    case("s2", False, ["in", "to", "into", " ", "the"], "into the tin", "into, a space, the and a space. No piece fits at the letter t of tin, so it gives -1, and then in fits."),
    case("s3", False, ["ab", "abcde", "cd"], "abcdabcde", "At the start abcde does not fit, so ab is taken and then cd. After that abcde fits."),
    case("h-empty-text", True, ["a"], ""),
    case("h-nothing-fits", True, ["xyz", "zz"], "xyxyyz x"),
    case("h-ends-inside-piece", True, ["abcdef", "a", "bcd"], "abcde"),
    case("h-fall-far-back", True, ["a", "abcdefgh", "cdefgx", "efg"], "abcdefgabcdefghabcdefgx"),
    case("h-fall-back-to-nothing", True, ["abcd", "bc"], "abcabcdabc"),
    case("h-spaces", True, [" ", "  ", " a", "a "], "a   a a    a "),
    case("h-powers", True, ["a" * k for k in (8, 1, 4, 2)], "a" * 31 + "b" + "a" * 15),
    case("h-whole-text", True, ["q" * 49, "q" * 50, "q" * 48 + "r"], "q" * 99 + "r"),
]
for i, a in enumerate([("ab", 6, 4, 60), ("abc", 15, 6, 300), ("ab ", 60, 10, 1000), (AZ, 200, 8, 2000), ("abcd", 400, 12, 2400)]):
    tests.append(case(f"h-rand-{i}", True, *rand(rng, *a)))
tests.append(case("h-large", True, *rand(rng, AZ, 5000, 9, 45000)))
tests.append(case("h-large-deep", True, ["a" * 49 + "b", "a"], "a" * 15000))
(here / "tests.json").write_text(json.dumps(tests, separators=(",", ":")) + "\n")
print(len(tests), "tests")
