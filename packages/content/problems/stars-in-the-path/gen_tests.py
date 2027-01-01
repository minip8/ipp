"""Regenerates tests.json deterministically from the Python reference solution, cross-checked
against a remembered recursion over segments and characters."""
import json, random, re, importlib.util, pathlib
from functools import lru_cache

here = pathlib.Path(__file__).parent
spec = importlib.util.spec_from_file_location("solution", here / "solution.py")
mod = importlib.util.module_from_spec(spec); spec.loader.exec_module(mod)

@lru_cache(None)
def fits(p, s):
    if not p: return not s
    if p[0] == "*": return any(fits(p[1:], s[k:]) for k in range(len(s) + 1))
    return bool(s) and p[0] in ("?", s[0]) and fits(p[1:], s[1:])


@lru_cache(None)
def matches(p, s):
    if not p: return not s
    if p[0] == "**": return any(matches(p[1:], s[k:]) for k in range(len(s) + 1))
    return bool(s) and fits(p[0], s[0]) and matches(p[1:], s[1:])


def case(id, hidden, paths, patterns, explanation=None):
    assert 1 <= len(paths) == len(set(paths)) <= 1000 and 1 <= len(patterns) <= 100, id
    for s, allowed in [(s, r"[a-z0-9._-]+") for s in paths] + [(s, r"[a-z0-9._?*-]+") for s in patterns]:
        assert len(s) <= 200 and s.count("/") < 20 and all(re.fullmatch(allowed, x) for x in s.split("/")), (id, s)
    assert len(patterns) * sum(map(len, paths)) <= 5 * 10**5, id
    archive = mod.SoundArchive(list(paths))
    got = [archive.find(p) for p in patterns]
    for p, g in zip(patterns, got):
        if max(map(len, paths)) <= 120: assert g == [s for s in paths if matches(tuple(p.split("/")), tuple(s.split("/")))], (id, p)
    t = {"id": id, "hidden": hidden, "ctorArgs": [paths], "calls": [{"method": "find", "args": [p]} for p in patterns], "expected": got}
    if explanation: t["explanation"] = explanation
    return t


def distinct(make, n):
    out = {}
    for _ in range(20 * n):
        if len(out) < n: out[make()] = None
    return list(out)


def loosen(rng, path):
    """A pattern made from a path, which it usually still matches."""
    out = []
    for seg in path.split("/"):
        r = rng.random()
        if r < 0.2: out.append("**"); continue
        if r < 0.3: out.append("**")
        if r < 0.4: out.append("*"); continue
        chars = list(seg)
        for _ in range(rng.randint(0, 2)):
            k = rng.randrange(len(chars)); chars[k] = rng.choice(["?", "*", "*" + chars[k], "**"])
        out.append("".join(chars))
    return "/".join(out)


rng = random.Random(5)
example = ["rain/roof/take-2.wav", "rain/take-1.wav", "door.wav", "rain/roof/old/take-9.wav"]
tests = [
    case("s1", False, example, ["rain/*.wav", "rain/**/take-?.wav", "**/roof/*", "*", "rain"],
         "A * stays within one segment, so the first pattern does not reach into rain/roof. The pattern \"rain\" would need a file with just that path."),
    case("s2", False, ["bell", "bell/low", "bell/low/long", "sunbell"], ["bell/**", "bell/*", "**/bell", "**", "*bell"],
         "** can stand for no segment, so \"bell/**\" matches \"bell\" and \"**/bell\" does too. It stands for whole segments only, so \"**/bell\" does not match \"sunbell\"."),
    case("s3", False, ["ab", "a.b", "a/b", "axyb"], ["a**b", "a?b", "a*b", "a/**/b", "***"],
         "No wildcard within a segment stands for a \"/\", and ** next to other characters is not special. Three stars alone are one *."),
    case("h-dots", True, ["a.wav", "axwav", ".wav", "wav", "a.b.wav", "-_.wav"], ["*.wav", "?.wav", "?wav", "*wav", ".*", "*.*.*", "a.*wav"]),
    case("h-exact", True, ["a", "b", "a/a", "a/a/a", "a/b/a"], ["a", "a/a", "a/a/a", "a/b", "?", "?/?", "??", "b/a"]),
    case("h-deep-positions", True, ["a", "a/a", "a/b", "b/a", "a/b/a", "b/a/b", "a/b/b/a", "b"],
         ["**", "**/**", "**/a", "a/**", "a/**/a", "**/a/**", "**/a/**/a", "**/*", "*/**", "**/*/*/**", "**/?/**/b/**", "a/**/**/a"]),
    case("h-stars-and-marks", True, ["a", "ab", "abc", "abab", "aab", "b"], ["*?", "?*?", "*a*b", "a*", "*b", "*ab", "***?***", "****", "a*b*", "?**"]),
]
letters = lambda k, n: "".join(rng.choice("ab.-"[:k]) for _ in range(rng.randint(1, n)))
for i, (n, q, k, longest, depth) in enumerate([(30, 30, 2, 2, 4), (60, 40, 3, 4, 5), (100, 40, 2, 3, 8), (60, 30, 4, 8, 3)]):
    paths = distinct(lambda: "/".join(letters(k, longest) for _ in range(rng.randint(1, depth))), n)
    tests.append(case(f"h-rand-{i}", True, paths, [loosen(rng, rng.choice(paths)) for _ in range(q)]))

# Many ways to place the wildcards, and nearly all of them fail only at the end.
tail = lambda i: "".join("cdef"[i >> s & 3] for s in (0, 2, 4, 6, 8))
tests.append(case("h-deep-many-ways", True, ["a/" * 19 + tail(i) for i in range(700)] + ["a/" * 19 + "b"],
                  ["**/a/**/a/**/a/**/a/**/a/**/b", "**/?/**/?/**/a/**/*/**/a/**/b/**", "a/**/a/**/a/**/a/**/a/**/a/b/**/a"]))
tests.append(case("h-star-many-ways", True, [("a" * (180 - i) + "/" + "a" * i) for i in range(1, 100)] + ["a" * 199 + "b", "a" * 200],
                  ["*a*a*a*a*a*a*a*a*a*b", "*a*?a*a??*a*a*a*a*b/*a*a*", "**/*a*a*a*a*a*a*a*c*/**", "a*a*a*a*a*a*a*a*a*b*"]))
folders = ["rain", "wind", "door", "steps", "crowd", "roof", "gravel", "old", "night", "far"]
paths = distinct(lambda: "/".join([rng.choice(folders) for _ in range(rng.randint(2, 9))] + [f"take-{rng.randint(1, 99)}.{rng.choice(['wav', 'mp3'])}"]), 1000)
tests.append(case("h-large", True, paths, ["rain/**/old/**/take-1?.wav", "**/*o*/r*/**/*9.mp3", "**/night/**/door/**/far/**/*-*.wav", "*/*/take-?.*",
                                           "**/old/**/old/**/old/*", "w*d/**/g*l/**/*7*", "**/take-100.wav", "**/????/????/????/*.mp3"]))
(here / "tests.json").write_text(json.dumps(tests, separators=(",", ":")) + "\n")
print(len(tests), "tests")
