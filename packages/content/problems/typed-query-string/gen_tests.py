"""Regenerates tests.json deterministically from the Python reference solution, cross-checked
against regular expressions that match whole parameters and items."""
import json, random, re, importlib.util, pathlib

here = pathlib.Path(__file__).parent
spec = importlib.util.spec_from_file_location("solution", here / "solution.py")
mod = importlib.util.module_from_spec(spec); spec.loader.exec_module(mod)

ITEM = r'(?:"(?:[^"\\]|\\.)*"|[^&,\[\]"\\]*)'
PARAM = re.compile(rf'(?:!(?P<flag>\w+)|(?P<key>\w+)=(?:\[(?P<list>{ITEM}(?:,{ITEM})*)\]|(?P<one>{ITEM})))(?P<end>&|$)')

def kind(raw):
    if raw[:1] == '"': return "s:" + re.sub(r"\\(.)", r"\1", raw[1:-1])
    if re.fullmatch(r"true|false", raw): return "b:" + raw
    return ("i:" if re.fullmatch(r"0|-?[1-9][0-9]*", raw) else "s:") + raw

def brute(text):
    pairs, pos = [], 0
    for _ in range(text.count("&") + 1 if text else 0):
        m = PARAM.match(text, pos)
        assert m, (text, pos)
        if m["flag"]: pairs.append((m["flag"], ["b:true"]))
        elif m["one"] is not None: pairs.append((m["key"], [kind(m["one"])]))
        elif m["list"] == "": pairs.append((m["key"], []))
        else:
            items = [x[1:] for x in re.findall(rf",{ITEM}", "," + m["list"])]
            pairs.append((m["key"], [kind(x) for x in items]))
        pos = m.end()
        if not m["end"]: break
    assert pos == len(text), text
    return [[key, *(v for k, vs in pairs if k == key for v in vs)] for key in dict.fromkeys(k for k, _ in pairs)]


def case(id, hidden, text, explanation=None):
    got = mod.Solution().readQuery(text)
    assert got == brute(text), (id, text, got, brute(text))
    t = {"id": id, "hidden": hidden, "ctorArgs": [], "calls": [{"method": "readQuery", "args": [text]}], "expected": [got]}
    if explanation: t["explanation"] = explanation
    return t


def item(rng):
    k = rng.randrange(6)
    if k == 0: return rng.choice(["", "-"]) + str(rng.randint(1, 9999))
    if k == 1: return rng.choice(["true", "false", "True", "0", "-0", "-", "007", "-07", "1.5", "+5", "12a", "", " 3", "--1"])
    if k == 2: return rng.choice(["loft", "a=b", "x!y", "two words", "!", "=", "sea-view", "i:4"])
    return '"' + "".join(rng.choice(["a", "b", "7", " ", ",", "&", "=", "[", "]", "!", '\\"', "\\\\"]) for _ in range(rng.randint(0, 6))) + '"'

def param(rng, keys):
    key = rng.choice(keys)
    k = rng.randrange(5)
    if k == 0: return "!" + key
    if k < 3: return key + "=" + item(rng)
    return key + "=[" + ",".join(item(rng) for _ in range(rng.choice([0, 1, 2, 3, 4]))) + "]"

def rand(rng, n, keys): return "&".join(param(rng, keys) for _ in range(n))


rng = random.Random(148)
for i in range(3000): case("check", True, rand(rng, rng.randint(1, 5), ["a", "B", "b", "k_1", "9"]))
tests = [
    case("s1", False, 'beds=2&!pool&area=["Old Town, North",7]&beds=any',
         "beds appears twice and keeps both values, at the place of its first appearance. The comma between the quotes belongs to the text, so area gets two values."),
    case("s2", False, 'id="42"&id=42&id=042&open=[]&note="a&b=\\"c\\""',
         "In quotes, 42 is a string. 042 starts with 0, so it is not a number. open is present without values. The & and = in note are inside quotes."),
    case("s3", False, "max=-15&tags=[,x]&tags=&!tags", "The list holds an empty item and x. The next parameter adds another empty string, and the last one adds true."),
    case("h-empty", True, ""),
    case("h-only-flag", True, "!a"),
    case("h-only-empty-list", True, "a=[]"),
    case("h-empty-list-then-value", True, "b=[]&a=1&b=2&b=[]"),
    case("h-empty-value-last", True, "a=1&b="),
    case("h-number-shapes", True, "n=[0,-0,-,-1,00,007,-07,+5,1.0,1e3,10,- 1, 1,12345678901234567890123]"),
    case("h-bool-shapes", True, 'b=[true,false,True,"true",truee,tru]&b=false&b="false"'),
    case("h-equals-in-value", True, "q=a=b&q==&q=!x&!q"),
    case("h-escapes", True, 'a="\\\\"&b="\\""&c=["\\\\","\\"]",","]&d=""'),
    case("h-brackets-in-quotes", True, 'a="[1,2]"&a=["[",2,"]"]&a=["]&b=1"]'),
    case("h-case-sensitive", True, "Key=1&key=2&KEY=3&key=4"),
]
for i, (n, k) in enumerate([(8, 3), (40, 5), (150, 12), (400, 150)]):
    tests.append(case(f"h-rand-{i}", True, rand(rng, n, [f"k{j}" for j in range(k)])))
tests.append(case("h-large-many-keys", True, "&".join(f"k{i * 7919 % 2500}={rng.choice(['true', '5', 'x'])}" for i in range(3500))))
tests.append(case("h-large-list", True, "a=[" + ",".join(str(i) for i in range(4000)) + "]&b=\"" + "&,]\\\\" * 2500 + '"'))
(here / "tests.json").write_text(json.dumps(tests, separators=(",", ":")) + "\n")
print(len(tests), "tests")
