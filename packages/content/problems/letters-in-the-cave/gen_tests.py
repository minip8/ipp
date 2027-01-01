"""Regenerates tests.json deterministically from the Python reference solution, cross-checked
against a recursive list of all codes, matched one by one against the start of the text."""
import json, random, string, importlib.util, pathlib

here = pathlib.Path(__file__).parent
spec = importlib.util.spec_from_file_location("solution", here / "solution.py")
mod = importlib.util.module_from_spec(spec); spec.loader.exec_module(mod)


def all_codes(passages, letters, at=0, path=""):
    if not passages[at]: return {letters[at]: path}
    out = {}
    for k, deeper in enumerate(passages[at]): out |= all_codes(passages, letters, deeper, path + str(k))
    return out


def brute(passages, letters, calls):
    codes, out = all_codes(passages, letters), []
    for method, text in calls:
        if method == "encode":
            res = ""
            for c in text: res += codes[c]
        else:
            res = ""
            for _ in range(len(text)):
                fits = [c for c, code in codes.items() if text.startswith(code)]
                assert len(fits) <= 1
                if not fits: break
                res += fits[0]; text = text[len(codes[fits[0]]):]
            if text: res = "?"
        out.append(res)
    return out


def case(id, hidden, passages, letters, calls, explanation=None):
    o = mod.CaveCode([list(p) for p in passages], letters)
    got = [getattr(o, m)(text) for m, text in calls]
    assert 2 <= len(passages) == len(letters) <= 10**4 and len(calls) <= 1000
    assert sum(len(x[1]) for x in calls) + sum(map(len, got)) <= 10**5
    assert all((ch == ".") == bool(p) for p, ch in zip(passages, letters)) and max(map(len, passages)) <= 10
    assert sorted(x for p in passages for x in p) == list(range(1, len(passages)))
    if len(passages) <= 400: assert got == brute(passages, letters, calls), id
    t = {"id": id, "hidden": hidden, "ctorArgs": [passages, letters], "calls": [{"method": m, "args": [x]} for m, x in calls], "expected": got}
    if explanation: t["explanation"] = explanation
    return t


def cave(rng, n, ends, tunnel):
    """A random cave of at most n chambers and `ends` dead ends; `tunnel` is the chance of a single passage."""
    kids, tips = [[]], [0]
    while tips and len(kids) < n:
        k = 1 if rng.random() < tunnel else rng.randint(2, 10)
        k = min(k, n - len(kids), ends - len(tips) + 1)
        at = tips.pop(rng.randrange(len(tips)))
        for _ in range(k):
            kids[at].append(len(kids)); tips.append(len(kids)); kids.append([])
    name = list(range(1, len(kids))); rng.shuffle(name); name = [0] + name
    passages = [[] for _ in kids]
    for i, p in enumerate(kids): passages[name[i]] = [name[x] for x in p]
    paint = iter(rng.sample(string.ascii_letters, 52))
    return passages, "".join("." if p else next(paint) for p in passages)


def chatter(rng, passages, letters, count, longest):
    used = letters.replace(".", "")
    o = mod.CaveCode(passages, letters)
    calls = []
    for _ in range(count):
        msg = "".join(rng.choice(used) for _ in range(rng.randint(1, longest)))
        code = o.encode(msg)
        calls.append(("encode", msg))
        calls.append(("decode", code))
        calls.append(("decode", code[:-1]))
        i = rng.randrange(len(code))
        calls.append(("decode", code[:i] + str(rng.randint(0, 9)) + code[i + 1:]))
    return passages, letters, calls


rng = random.Random(171)
demo = ([[3, 1, 4], [], [], [2, 5], [6], [], [7, 8], [], []], ".te..a.ns")
tests = [
    case("s1", False, *demo, [("encode", "seat"), ("decode", "20100011"), ("decode", "20")],
         "s, e, a, t are 201, 00, 01 and 1. The code 20 ends in chamber 6, where no letter is painted."),
    case("s2", False, *demo, [("decode", "1200"), ("decode", "13"), ("encode", ""), ("decode", "")],
         "1 is t and 200 is n. In 13, the chamber at the entrance has no passage 3. An empty message has an empty code."),
    case("s3", False, [[2], [], [1]], ".Q.", [("encode", "QQ"), ("decode", "000000"), ("decode", "000"), ("decode", "001")],
         "The only letter is two passages deep, so its code is 00. In 001, the second letter would start with passage 1, which does not exist."),
    case("h-two-chambers", True, [[1], []], ".x", [("encode", "xxx"), ("decode", "0000"), ("decode", "01"), ("decode", "9")]),
    case("h-ten-passages", True, [[10, 9, 8, 7, 6, 5, 4, 3, 2, 1]] + [[]] * 10, ".abcdefghij",
         [("encode", "jihgfedcba"), ("decode", "9876543210"), ("encode", "aajj"), ("decode", "0000")]),
    case("h-case-matters", True, [[1, 2], [], [3, 4], [], []], ".a.Ab", [("encode", "aAbA"), ("decode", "0101110"), ("decode", "010111")]),
]
for i, (n, ends, tunnel, count, longest) in enumerate([(8, 5, 0.3, 6, 5), (20, 10, 0.5, 10, 8), (60, 30, 0.3, 20, 12), (200, 52, 0.7, 20, 20), (400, 52, 0.9, 15, 15)]):
    tests.append(case(f"h-rand-{i}", True, *chatter(rng, *cave(rng, n, ends, tunnel), count, longest)))
tests.append(case("h-many-calls", True, *chatter(rng, *cave(rng, 700, 52, 0.9), 75, 3)))

# One tunnel of 4500 chambers with two dead ends at its far end, and one at the entrance.
deep = [[i + 1] for i in range(4500)] + [[], [], []]
deep[0] = [1, 4502]; deep[4499] = [4500, 4501]
paint = "." * 4500 + "yzw"
o = mod.CaveCode(deep, paint)
tests.append(case("h-deep", True, deep, paint, [("encode", "wz"), ("decode", o.encode("yww")), ("decode", o.encode("z")[:-1])]))
# Short codes and long messages in a cave that is mostly one long tunnel.
p = [[i + 1] for i in range(2500)] + [[]]
p[0] = [2501, 2502, 1, 2503]; p += [[], [2504, 2505, 2506], [], [], [], []]
paint = "." * 2500 + "mn.opqr"
words = "".join(rng.choice("nopqr") for _ in range(12000))
code = mod.CaveCode(p, paint).encode(words)
tests.append(case("h-large", True, p, paint, [("encode", words), ("decode", code)]))
(here / "tests.json").write_text(json.dumps(tests, separators=(",", ":")) + "\n")
print(len(tests), "tests")
