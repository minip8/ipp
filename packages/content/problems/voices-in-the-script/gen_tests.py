"""Regenerates tests.json deterministically from the Python reference solution, cross-checked
against a tree built by an XML parser."""
import json, random, re, importlib.util, pathlib
import xml.etree.ElementTree as ET

here = pathlib.Path(__file__).parent
spec = importlib.util.spec_from_file_location("solution", here / "solution.py")
mod = importlib.util.module_from_spec(spec); spec.loader.exec_module(mod)


def brute(script, initial):
    spoken = []

    def walk(part, mine):
        spoken.append((mine, part.text))
        for inner in part:
            walk(inner, inner.tag.startswith(initial))
            spoken.append((mine, inner.tail))

    walk(ET.fromstring("<ROOT>" + script + "</ROOT>"), False)
    trimmed = [text.strip(" ") for mine, text in spoken if mine and text]
    return " ".join(t for t in trimmed if t)


def check_input(script, initial):
    assert len(script) <= 10**5 and re.fullmatch("[a-z]", initial)
    assert re.fullmatch(r"(</?[a-z][a-z0-9]{0,9}>|[A-Za-z0-9 .,!?'-])*", script)
    open_names = []
    for slash, name in re.findall(r"<(/?)([a-z0-9]+)>", script):
        if slash: assert open_names.pop() == name
        else: open_names.append(name)
    assert not open_names


def case(id, hidden, script, initial, explanation=None):
    check_input(script, initial)
    got = mod.Solution().linesToRead(script, initial)
    if len(script) <= 5000: assert got == brute(script, initial), id
    t = {"id": id, "hidden": hidden, "ctorArgs": [], "calls": [{"method": "linesToRead", "args": [script, initial]}], "expected": [got]}
    if explanation: t["explanation"] = explanation
    return t


NAMES = ["sam", "sue", "s", "s2", "owl", "fox", "os", "ash", "bess", "o"]
WORDS = ["Who", "is", "there?", "Hoo", "no,", "it's", "me", "-", "s", "3", "wait!", "  ", " "]


def rand(rng, tags, deeper):
    """`tags` parts; the chance of opening one rather than closing one is `deeper`."""
    out, open_names, left = [], [], tags
    while left or open_names:
        if rng.random() < 0.6:
            out.append(rng.choice(["", " ", "  "]) + " ".join(rng.choices(WORDS, k=rng.randint(1, 3))) + rng.choice(["", " "]))
        if left and (not open_names or rng.random() < deeper):
            open_names.append(rng.choice(NAMES)); out.append(f"<{open_names[-1]}>"); left -= 1
        else:
            out.append(f"</{open_names.pop()}>")
    return "".join(out)


rng = random.Random(11)
for _ in range(3000):
    script = rand(rng, rng.randint(0, 8), rng.random() * 0.8 + 0.1)
    check_input(script, "s")
    for initial in "so": assert mod.Solution().linesToRead(script, initial) == brute(script, initial), script

deep = 5500
tests = [
    case("s1", False, "Night. <sam>Who is <owl>Hoo</owl> there? </sam><sue> Only me </sue>", "s",
         "sam says \"Who is\" and \"there?\", then sue says \"Only me\"."),
    case("s2", False, "<fox>Stop <ash>Why</ash><fred>  I   see  </fred> now</fox>", "f",
         "fox says \"Stop\", fred says \"I   see\" with its inner spaces kept, and fox ends with \"now\". ash does not start with f."),
    case("s3", False, "A door opens. <owl>Hoo<sam>  </sam></owl>", "s",
         "The only piece that belongs to sam has nothing but spaces, so nothing is read."),
    case("h-empty", True, "", "a"),
    case("h-no-tags", True, "some silence, then steps", "s"),
    case("h-empty-parts", True, "<s></s><s> </s><s>a</s><s></s><s>b</s>", "s"),
    case("h-script-order", True, "<sam>a<sue>b<sid>c</sid>d</sue>e</sam>", "s"),
    case("h-hidden-by-inner", True, "<sam><owl>one<sue>two</sue>three</owl></sam>", "s"),
    case("h-outer-not-mine", True, "<owl>x<o1>y<sam>z</sam>y</o1>x</owl> sam says s", "s"),
    case("h-letter-inside-name", True, "<as>no</as><bus>no</bus><s9>yes</s9><x>s</x>", "s"),
    case("h-same-name-nested", True, "<z>1<z>2<z>3</z>4</z>5</z>", "z"),
]
for i, (tags, deeper) in enumerate([(12, 0.5), (40, 0.3), (80, 0.6), (150, 0.9)]):
    tests.append(case(f"h-rand-{i}", True, rand(rng, tags, deeper), "so"[i % 2]))
tests.append(case("h-deep", True, "".join(f"<{'so'[i % 2]}>{i % 10} " for i in range(deep)) + "".join(f" {i % 7}</{'so'[i % 2]}>" for i in reversed(range(deep))), "s"))
tests.append(case("h-large", True, rand(rng, 4200, 0.5), "s"))
(here / "tests.json").write_text(json.dumps(tests, separators=(",", ":")) + "\n")
print(len(tests), "tests", max(len(t["calls"][0]["args"][0]) for t in tests))
