"""Regenerates tests.json. The expected result is the input sorted by key, so it does not depend on
the reference solution, which is run through the harness as a check. The tests also have to catch
several formats that look right at first."""
import json, random, pathlib

here = pathlib.Path(__file__).parent


def through_harness(source):
    scope = {}
    exec(source + "\n" + (here / "harness.py").read_text(), scope)
    return lambda entries: scope["SaveAndLoad"]().saveAndLoad(entries)


def settings_class(save, load):
    return f"import re\nclass Settings:\n    def save(self, m): return {save}\n    def load(self, s): return {load}\n"


reference = through_harness((here / "solution.py").read_text())
WRONG = {
    "lines": settings_class(r"'\n'.join(k + '=' + v for k, v in m.items())", r"dict(x.split('=', 1) for x in s.split('\n')) if s else {}"),
    "rare separator": settings_class("''.join(k + '|~|' + v + '|~|' for k, v in m.items())", "dict(zip(s.split('|~|')[:-1:2], s.split('|~|')[1::2]))"),
    "control characters": settings_class(r"''.join(k + '\x1f' + v + '\x1e' for k, v in m.items())", r"dict(x.split('\x1f') for x in s.split('\x1e')[:-1])"),
    "separator escaped, escape not": settings_class(
        r"''.join(x.replace(',', '\\,') + ',' for e in m.items() for x in e)",
        r"(lambda p: dict(zip(p[::2], p[1::2])))([x.replace('\\,', ',') for x in re.split(r'(?<!\\),', s)[:-1]])"),
    "length found anywhere": settings_class("''.join(f'{len(x)}:{x}' for e in m.items() for x in e)", "(lambda p: dict(zip(p[::2], p[1::2])))(re.findall(r'\\d+:([^:]*)(?=\\d+:|$)', s))"),
}


def case(id, hidden, entries, explanation=None):
    keys = [k for k, _ in entries]
    assert len(set(keys)) == len(keys) <= 10**4 and all(0 < ord(c) < 128 for e in entries for s in e for c in s), id
    want = sorted([k, v] for k, v in entries)
    assert reference(entries) == want, id
    t = {"id": id, "hidden": hidden, "ctorArgs": [], "calls": [{"method": "saveAndLoad", "args": [entries]}], "expected": [want]}
    if explanation: t["explanation"] = explanation
    return t


def rand(rng, n, alphabet, longest):
    word = lambda: "".join(rng.choice(alphabet) for _ in range(rng.randint(0, longest)))
    return [list(e) for e in {word(): word() for _ in range(n)}.items()]


rng = random.Random(12)
every = [chr(c) for c in range(1, 128)]
for _ in range(2000):
    e = rand(rng, rng.randint(0, 6), rng.choice(["1:", "0123:#", ",\\", every]), 5)
    assert reference(e) == sorted(e)

tests = [
    case("s1", False, [["name", "Ada"], ["note", "a=b, c=d"], ["", "x"]], "The same three entries. The empty key sorts first."),
    case("s2", False, [], "An empty map comes back empty."),
    case("s3", False, [["", ""]], "One entry whose key and value are both empty is not the same as an empty map."),
    case("h-line-breaks", True, [["address", "1 Main St\nFlat 2\r\n"], ["\n", "\n\n"], ["\t", " "], [" ", "\t"]]),
    case("h-separators", True, [[a + b, b + a] for a in ",;:=|#/&" for b in ",;:=|#/&"]),
    case("h-rare-separators", True, [["|~|", "a|~|b"], ["::", "<END>"], ["\x1f", "\x1e"], ["\x01\x02", "\x7f"], ["--", "%%"], ["|", "~|"]]),
    case("h-backslashes", True, [["path", "C:\\new\\"], ["\\", "\\\\"], ["a\\", ","], ["a\\,", "\\n"], ["\\0", "\\\\,"]]),
    case("h-quotes", True, [["\"", "'"], ["{\"a\":1}", "[\"b\", null]"], ["'''", "\"\"\""], ["None", "{}"]]),
    case("h-looks-like-lengths", True, [["3:abc", "4:3:ab"], ["12", "5"], ["5", "12"], ["1:", ":1"], ["0:", "0:0:"], ["007", "-1"], ["3#a", "1#"]]),
    case("h-empty-values", True, [["a", ""], ["b", ""], ["", "0"], ["0", ""]]),
    case("h-digits-around", True, [[str(i), str(i * i) * (i % 4)] for i in range(40)]),
    case("h-percent-and-hex", True, [["%20", "%"], ["%%", "%25"], ["&amp;", "&"], ["41", "A"], ["=3D", "="]]),
    case("h-all-characters", True, [[c, "".join(every)[i:i + 3]] for i, c in enumerate(every)]),
    case("h-rand-digits", True, rand(rng, 200, "0123456789:", 6)),
    case("h-rand-escapes", True, rand(rng, 200, ",\\\"", 6)),
    case("h-rand-all", True, rand(rng, 200, every, 25)),
    case("h-one-long", True, [["log", "".join(rng.choice("ab1:,\n") for _ in range(20000))]]),
    case("h-large", True, rand(rng, 2500, "abcdefghij0123:,= ", 14)),
]
for name, source in WRONG.items():
    attempt, caught = through_harness(source), []
    for t in tests:
        try: ok = attempt(t["calls"][0]["args"][0]) == t["expected"][0]
        except ValueError: ok = False
        if not ok: caught.append(t["id"])
    assert caught, name
    print(f"{name}: caught by {len(caught)}")
(here / "tests.json").write_text(json.dumps(tests, separators=(",", ":")) + "\n")
print(len(tests), "tests", (here / "tests.json").stat().st_size)
