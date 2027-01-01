"""Regenerates tests.json deterministically from the Python reference solution, cross-checked
against Python's json module. The place of an error is checked by trying to complete a prefix."""
import json, random, re, importlib.util, itertools, pathlib

here = pathlib.Path(__file__).parent
spec = importlib.util.spec_from_file_location("solution", here / "solution.py")
mod = importlib.util.module_from_spec(spec); spec.loader.exec_module(mod)

class Num(str): pass
class Obj(list): pass

def refuse(_): raise ValueError  # NaN and Infinity, which the module would accept

def load(text):
    return json.loads(text, parse_int=Num, parse_float=Num, parse_constant=refuse, object_pairs_hook=Obj)

def valid(text):
    try: load(text)
    except ValueError: return False
    return True

def leaves(v, steps=()):
    if isinstance(v, list):
        kids = v if isinstance(v, Obj) else [(str(i), x) for i, x in enumerate(v)]
        if not kids: return [["object" if isinstance(v, Obj) else "array", "", *steps]]
        return [l for k, x in kids for l in leaves(x, (*steps, k))]
    if v is None: return [["null", "null", *steps]]
    if isinstance(v, bool): return [["bool", str(v).lower(), *steps]]
    return [["number" if isinstance(v, Num) else "string", str(v), *steps]]

# Something from ENDS finishes the token a prefix stops in, and something from CLOSERS every bracket.
ENDS = ["", "0", '"', 'n"', ':0', '":0', 'n":0', '"":0'] + [w[i:] for w in ("true", "false", "null") for i in range(1, len(w))]
CLOSERS = ["".join(c) for n in range(5) for c in itertools.product("]}", repeat=n)]

def brute(text):
    if valid(text): return leaves(load(text))
    low, high = 0, len(text)  # the longest prefix that can still become valid
    while low < high:
        mid = (low + high + 1) // 2
        if any(valid(text[:mid] + e + c) for e in ENDS for c in CLOSERS): low = mid
        else: high = mid - 1
    return [["error", str(low)]]


def case(id, hidden, text, explanation=None, check=True):
    got = mod.Solution().readJson(text)
    if re.search(r"\\[bfru]", text): check = False  # escapes only the module knows
    if check: assert got == brute(text), (id, text, got, brute(text))
    elif got[0][0] != "error": assert got == leaves(load(text)), id
    t = {"id": id, "hidden": hidden, "ctorArgs": [], "calls": [{"method": "readJson", "args": [text]}], "expected": [got]}
    if explanation: t["explanation"] = explanation
    return t


def gap(rng):
    return "".join(rng.choice(" \t\n\r") for _ in range(rng.choice([0, 0, 0, 1, 2])))

def string(rng):
    return '"' + "".join(rng.choice(["a", "k", "x", "7", " ", ",", "]", "{", ":", '\\"', "\\\\", "\\/", "\\n", "\\t"]) for _ in range(rng.randint(0, 5))) + '"'

def number(rng):
    return rng.choice(["", "-"]) + rng.choice(["0", "7", "10", "905"]) + rng.choice(["", "", ".0", ".25"]) + rng.choice(["", "", "e5", "E-07", "e+0"])

def value(rng, depth, width=3):
    kind = rng.randrange(7 if depth else 4)
    if kind == 0: s = string(rng)
    elif kind == 1: s = number(rng)
    elif kind < 4: s = rng.choice(["true", "false", "null", "0", '""'])
    elif kind == 4: s = rng.choice(["{", "["]) + gap(rng); s += "}" if s[0] == "{" else "]"
    elif kind == 5: s = "[" + ",".join(value(rng, depth - 1, width) for _ in range(rng.randint(1, width))) + "]"
    else: s = "{" + ",".join(gap(rng) + string(rng) + gap(rng) + ":" + value(rng, depth - 1, width) for _ in range(rng.randint(1, width))) + "}"
    return gap(rng) + s + gap(rng)

def damage(rng, s):
    i = rng.randint(0, len(s))
    how = rng.randrange(4)
    if how == 0: return s[:i]
    if how == 1: return s[:i] + s[i + 1:]
    return s[:i] + rng.choice('{}[],:"\\0-.e1tn \n') + s[i + (how == 2):]


rng = random.Random(783)
for i in range(1500): case("check", True, value(rng, 3))
for i in range(250): case("check", True, damage(rng, value(rng, 3, 2)))
for s in ("[-", "-a", "01", "-01", "1.", "1.x", ".5", "+1", "1e", "1e+", "1e+x", "1.5.2", "trie", "nul", "falsey", "1 2", "{,}", "[,1]", "[1,]", '{"a":1,}', '{"a" 1}', "{1:2}", '{"a"}',
          '{"a":}', "[1 2]", "[1}", '{"a":1]', "]", '"a', '"a\\', '"\\x"', '"a\tb"', '"a\nb"', "'a'", "True", "NaN", "Infinity", "-Infinity", "// x", "[[[[1,", "", "  ", "[1],", '{"a":[1,{"b":"}'):
    case("check", True, s)

nested = "".join('{"d":' if i % 2 else "[0," for i in range(100)) + '"end"' + "".join("}" if i % 2 else "]" for i in reversed(range(100)))
rows = [{"id": i, "name": rng.choice(["fan", "pump", "valve"]), "load": rng.randint(-99, 99) / 4, "on": rng.random() < 0.5, "tags": [] if i % 5 else ["x,y", None]} for i in range(390)]
large = json.dumps({"rows": rows})
many = lambda *texts: [case(f"{n}", True, s) for n, s in texts]
tests = [
    case("s1", False, '{"port": 80, "tags": ["a\\/b", {}], "on": true}', "The escape \\/ means a plain slash. The empty object is the second item of tags, so its steps are tags and 1."),
    case("s2", False, "[1, 02]", "[1, 0 could still become valid, but the 2 at position 5 cannot follow a leading 0."),
    case("s3", False, ' [[-0.50e3, null], "x\\ty"] ', "Numbers are returned as written. In the string, \\t is replaced by a real tab."),
    *many(("h-top-level-string", '"[1, {\\"a\\": 2}]"'), ("h-top-level-number", "\n0\r\n"), ("h-empty-text", ""), ("h-only-space", " \t "),
          ("h-same-key", '{"a":1,"a":{"a":2},"":3}'), ("h-trailing-comma", '{"a": [1, 2], }'), ("h-trailing-comma-array", "[1, 2, ]"), ("h-half-literal", "[true, trie]"), ("h-literal-cut-off", '{"a": fals'),
          ("h-second-value", '{"a": 1} {'), ("h-wrong-bracket", '{"a": [1, 2}'), ("h-open-string", '["abc, 1]'), ("h-raw-newline", '["ab\nc"]'), ("h-bad-escape", '["a\\qb"]'),
          ("h-cut-after-backslash", '["a\\'), ("h-number-no-fraction", "[1.]"), ("h-number-no-exponent", '[2e+, 1]'), ("h-minus", "[-]"), ("h-key-not-string", '{"a": 1, b: 2}'), ("h-no-colon", '{"a", 1}'),
          ("h-escapes", '{"\\"q\\"": "\\\\n\\n\\t\\/", "{[,:]}": "]"}')),
    case("h-deep", True, nested, check=False),
    case("h-deep-cut", True, nested[:-1], check=False),
]
for i in range(4): tests.append(case(f"h-rand-{i}", True, "[" + ",".join(value(rng, 4, 4) for _ in range(6)) + "]"))
tests.append(case("h-large", True, large, check=False))
tests.append(case("h-large-error-at-end", True, large[:-2] + ",]}", check=False))
assert tests[-1]["expected"] == [[["error", str(len(large) - 1)]]]
tests.append(case("h-long-string", True, '["' + "ab, " * 5000 + '"]', check=False))
(here / "tests.json").write_text(json.dumps(tests, separators=(",", ":")) + "\n")
print(len(tests), "tests")
