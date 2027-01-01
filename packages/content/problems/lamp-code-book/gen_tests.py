"""Regenerates tests.json deterministically from the Python reference solution, cross-checked
against a plain version that keeps every tree as a table of codes."""
import json, random, importlib.util, pathlib

here = pathlib.Path(__file__).parent
spec = importlib.util.spec_from_file_location("solution", here / "solution.py")
mod = importlib.util.module_from_spec(spec); spec.loader.exec_module(mod)
CHARS = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz"


def written(codes):
    """The written tree for a table of codes."""
    if "" in codes.values(): return next(iter(codes))
    return "*" + "".join(written({c: code[1:] for c, code in codes.items() if code[0] == side}) for side in "01")


def brute_encode(text):
    if not text: return ["", ""]
    trees = [(text.count(c), {c: ""}) for c in set(text)]
    while len(trees) > 1:
        trees.sort(key=lambda t: min(t[1])); trees.sort(key=lambda t: t[0])
        (w1, a), (w2, b), *rest = trees
        trees = rest + [(w1 + w2, {**{c: "0" + p for c, p in a.items()}, **{c: "1" + p for c, p in b.items()}})]
    codes = trees[0][1]
    return ["".join(codes[c] or "0" for c in text), written(codes)]


def shape(rng, chars):
    """A random tree over these characters, as a table of codes."""
    if len(chars) == 1: return {chars[0]: ""}
    cut = rng.randint(1, len(chars) - 1)
    return {**{c: "0" + p for c, p in shape(rng, chars[:cut]).items()}, **{c: "1" + p for c, p in shape(rng, chars[cut:]).items()}}


def enc(text):
    got = mod.LampCode().encode(text)
    assert got == brute_encode(text), text
    assert mod.LampCode().decode(*got) == text
    return "encode", [text], got


def dec(text, codes):
    bits, tree = "".join(codes[c] or "0" for c in text), written(codes)
    assert mod.LampCode().decode(bits, tree) == text
    return "decode", [bits, tree], text


def both(text):
    e = enc(text)
    return [e, ("decode", e[2], text)]


def case(id, hidden, calls, explanation=None):
    t = {"id": id, "hidden": hidden, "ctorArgs": [], "calls": [{"method": m, "args": a} for m, a, _ in calls], "expected": [r for _, _, r in calls]}
    if explanation: t["explanation"] = explanation
    return t


def text(rng, n, chars, skew=0.0):
    return "".join(rng.choices(chars, [(i + 1) ** -skew for i in range(len(chars))], k=n))


rng = random.Random(41)
for _ in range(3000): enc(text(rng, rng.randint(0, 14), "aBc3dZ"[:rng.randint(1, 6)]))
fib = [1, 1]
while len(fib) < 16: fib.append(fib[-1] + fib[-2])
deep = [c for c, f in zip("qZ7bTc0RmXeK4wPa", fib) for _ in range(f)]
rng.shuffle(deep)
mixed = list(CHARS); rng.shuffle(mixed)
chain = {c: "1" * i + "0" for i, c in enumerate(mixed[:40])}; chain[mixed[40]] = "1" * 40

tests = [
    case("s1", False, both("cocoa"), "The codes are o = 0, a = 10 and c = 11, as worked out above."),
    case("s2", False, both("zzz") + both(""), "One distinct character has the code 0, so three of them give 000 and the tree is just that character. An empty text gives two empty strings."),
    case("s3", False, [enc("Hut7"), dec("7Hut7", {"7": "00", "H": "01", "t": "10", "u": "11"})],
         "All four weights are 1. First 7 and H are joined, then t and u, and then those two trees: 7 = 00, H = 01, t = 10, u = 11. The second call uses the same tree."),
    case("h-two", True, both("ab") + both("ba") + both("bbba") + both("aB")),
    case("h-decode-single", True, [dec("QQQQQ", {"Q": ""}), dec("0", {"0": ""}), dec("1", {"1": ""})]),
    case("h-digits", True, both("1001") + both("0000111") + both("10")),
    case("h-joined-ties", True, both("aabbcd") + both("ddccba") + both("aaabbbcccd") + both("zzyyxxwv") + both("eeeddccbbaa")),
    case("h-all-equal", True, both(CHARS[::-1]) + both(CHARS[:33] * 2)),
    case("h-other-tree", True, [dec("mississippi", {"i": "000", "s": "001", "p": "01", "m": "1"}), dec("abcabc", {"c": "0", "b": "10", "a": "11"})]),
    case("h-chain", True, [dec(text(rng, 300, mixed[:41]), chain)]),
    case("h-many-small", True, [c for _ in range(60) for c in both(text(rng, rng.randint(0, 12), "abcdeF9"[:rng.randint(1, 7)]))]),
]
for i, (n, k, skew) in enumerate([(60, 5, 0), (200, 20, 0.5), (400, 62, 0), (600, 62, 1.2)]):
    tests.append(case(f"h-rand-{i}", True, both(text(rng, n, mixed[:k], skew))))
for i, k in enumerate([7, 30, 62]):
    chars = rng.sample(mixed, k)
    tests.append(case(f"h-rand-tree-{i}", True, [dec(text(rng, 200, chars), shape(rng, chars))]))
tests.append(case("h-deep", True, both("".join(deep))))
tests.append(case("h-large", True, both(text(rng, 13000, mixed, 1.6))))
(here / "tests.json").write_text(json.dumps(tests, separators=(",", ":")) + "\n")
print(len(tests), "tests")
