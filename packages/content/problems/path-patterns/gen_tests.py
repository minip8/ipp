"""Regenerates tests.json deterministically from the Python reference solution, cross-checked
against a regular expression for the whole pattern and itertools.product."""
import itertools, json, random, re, importlib.util, pathlib

here = pathlib.Path(__file__).parent
spec = importlib.util.spec_from_file_location("solution", here / "solution.py")
mod = importlib.util.module_from_spec(spec); spec.loader.exec_module(mod)

GROUP = r"\[[^\[\]|]*(?:\|[^\[\]|]*)+\]"


def brute(pattern):
    if re.sub(GROUP, "", pattern).count("[") or re.sub(GROUP, "", pattern).count("]"): return [pattern]
    groups = [g[1:-1].split("|") for g in re.findall(GROUP, pattern)]
    texts = re.split(GROUP, pattern)
    return [texts[0] + "".join(o + t for o, t in zip(pick, texts[1:])) for pick in itertools.product(*groups)]


def case(id, hidden, pattern, explanation=None):
    got = mod.Solution().expandPattern(pattern)
    assert got == brute(pattern), id
    assert len(pattern) <= 1000 and (got == [pattern] or sum(map(len, got)) <= 10**5 and len(got) <= 10**4), id
    t = {"id": id, "hidden": hidden, "ctorArgs": [], "calls": [{"method": "expandPattern", "args": [pattern]}], "expected": [got]}
    if explanation: t["explanation"] = explanation
    return t


rng = random.Random(31)
def word(low, high): return "".join(rng.choice("abcxyz0189/._-") for _ in range(rng.randint(low, high)))
def group(low, high): return "[" + "|".join(word(0, 4) for _ in range(rng.randint(low, high))) + "]"
def good(groups, options): return word(0, 6) + "".join(group(2, options) + word(0, 5) for _ in range(groups))


def damaged(groups):
    p = good(groups, 4)
    at = rng.choice([i for i, c in enumerate(p) if c in "[]"])
    return p[:at] + rng.choice(["", p[at] * 2, "[" if p[at] == "]" else "]"]) + p[at + 1:]


for _ in range(20000):  # short strings of the special characters: every kind of broken pattern
    p = "".join(rng.choice("[[]]||a") for _ in range(rng.randint(1, 12)))
    assert mod.Solution().expandPattern(p) == brute(p), p

tests = [
    case("s1", False, "cam/[day|night]/[1|2].jpg", "Two options times two options. The first group changes slowest, so both day paths come first."),
    case("s2", False, "log[|s]", "The first option is empty, which gives log."),
    case("s3", False, "cam/[day]/[1|2].jpg", "The group [day] has only one option, so the whole pattern is not well formed and stays as it is."),
    case("h-plain", True, "srv/data.v1/a-b_c"),
    case("h-bar-outside", True, "a|b[c|d]|e"),
    case("h-wrong-order", True, "a]b|c["),
    case("h-balanced-wrong-order", True, "[a|b]]x|y[[c|d]"),
    case("h-never-closed", True, "x/[a|b]/[c|d"),
    case("h-never-opened", True, "x/[a|b]/c|d]"),
    case("h-inside-another", True, "p[a|b[c|d]|e]"),
    case("h-no-options", True, "a[]b[c|d]"),
    case("h-all-empty", True, "[||]"),
    case("h-same-path-twice", True, "[a|ab][bc|c]"),
    case("h-neighbours", True, "[a|b|][0|1][|/]"),
    case("h-rand-one", True, good(1, 9)),
    case("h-rand-few", True, good(3, 4)),
    case("h-rand-many", True, good(6, 4)),
    case("h-rand-damaged", True, damaged(5)),
    case("h-wide", True, "v" + "[" + "|".join(str(i) for i in range(240)) + "]/end"),
    case("h-broken-at-the-end", True, "[a|b]" * 190 + "/[c]"),
    case("h-large", True, "[a|b]" * 11 + "/[x|y]"),
]
(here / "tests.json").write_text(json.dumps(tests, separators=(",", ":")) + "\n")
print(len(tests), "tests")
