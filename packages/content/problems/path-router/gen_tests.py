"""Regenerates tests.json deterministically from the Python reference solution, cross-checked
against regular expressions for every pattern, tried in order of precedence."""
import json, random, re, importlib.util, pathlib

here = pathlib.Path(__file__).parent
spec = importlib.util.spec_from_file_location("solution", here / "solution.py")
mod = importlib.util.module_from_spec(spec); spec.loader.exec_module(mod)


class Model:
    def __init__(self):
        self.patterns = {}  # shape -> (regex, handler); "~" sorts after letters and digits

    def add(self, pattern, handler):
        shape = tuple(re.sub(r"\{.*\}", "~", s) for s in pattern.split("/"))
        if shape in self.patterns: return False
        self.patterns[shape] = (re.compile(re.sub(r"\{(\w+)\}", r"(?P<\1>[^/]+)", pattern)), handler)
        return True

    def find(self, path):
        hits = [(["~" == s for s in shape], rx.fullmatch(path), h) for shape, (rx, h) in self.patterns.items() if rx.fullmatch(path)]
        if not hits: return []
        _, m, h = min(hits, key=lambda x: x[0])
        return [h] + [f"{k}={v}" for k, v in m.groupdict().items()]


def run(cls, ops):
    o = cls()
    return [getattr(o, m)(*a) for m, *a in ops]


def case(id, hidden, ops, explanation=None):
    got = run(mod.Router, ops)
    if len(ops) <= 1000: assert got == run(Model, ops), id
    t = {"id": id, "hidden": hidden, "ctorArgs": [], "calls": [{"method": m, "args": a} for m, *a in ops], "expected": got}
    if explanation: t["explanation"] = explanation
    return t


A, F = "add", "find"
NAMES = ["id", "x", "name", "key", "u", "v", "w", "z"]


def pattern(rng, words, depth, share):
    names = rng.sample(NAMES, len(NAMES))
    return "/" + "/".join("{%s}" % names.pop() if rng.random() < share else rng.choice(words) for _ in range(rng.randint(0, depth)))


def rand(rng, n, words, depth, adds, share=0.4):
    ops = []
    for i in range(n):
        if rng.random() < adds: ops.append([A, pattern(rng, words, depth, share), f"h{i}"])
        else: ops.append([F, "/" + "/".join(rng.choice(words + ["other"]) for _ in range(rng.randint(0, depth)))])
    return ops


rng = random.Random(320)
tests = [
    case("s1", False, [[A, "/shops/{shop}", "showShop"], [A, "/shops/new", "newShop"], [A, "/shops/{id}", "other"], [A, "/shops/{shop}/menu/{dish}", "dish"],
         [F, "/shops/12"], [F, "/shops/new"], [F, "/shops/new/menu/soup"], [F, "/shops"]],
         "The third pattern differs from the first only in a name. For \"/shops/new\" the literal wins; \"/shops/new/menu/soup\" matches only the last pattern. Nothing is registered for \"/shops\"."),
    case("s2", False, [[A, "/{a}/x", "first"], [A, "/k/{b}", "second"], [F, "/k/x"], [F, "/j/x"], [F, "/j/y"]],
         "Both patterns match \"/k/x\". They differ in the first segment, where the second pattern has the literal."),
    case("s3", False, [[F, "/"], [A, "/", "home"], [A, "/{page}", "page"], [F, "/"], [F, "/home"], [A, "/", "again"]],
         "\"/\" has no segments, so \"/{page}\" does not match it."),
    case("h-same-node-other-names", True, [[A, "/a/{x}/b", "one"], [A, "/a/{y}/c", "two"], [A, "/a/{z}", "three"], [F, "/a/1/b"], [F, "/a/1/c"], [F, "/a/1"], [F, "/a/1/d"], [A, "/a/{q}/c", "no"], [F, "/a/2/c"]]),
    case("h-deep-return", True, [[A, "/a/b/c/d", "lit"], [A, "/a/{x}/c/e", "mid"], [A, "/{w}/b/{y}/f", "wide"], [A, "/{p}/{q}/{r}/{s}", "all"], [F, "/a/b/c/d"], [F, "/a/b/c/e"], [F, "/a/b/c/f"], [F, "/a/b/c/g"], [F, "/a/b/c"]]),
    case("h-prefix-is-no-match", True, [[A, "/a/b/c", "abc"], [F, "/a"], [F, "/a/b"], [F, "/a/b/c/d"], [F, "/a/bc"], [F, "/ab/c"], [F, "/"], [A, "/a/b", "ab"], [F, "/a/b"]]),
    case("h-name-equals-literal", True, [[A, "/{shops}", "p"], [A, "/shops", "l"], [F, "/shops"], [F, "/shop"], [A, "/{other}", "no"]]),
    case("h-order-of-adding", True, [[A, "/{x}/{y}", "h2"], [A, "/{x}/b", "h1"], [A, "/a/{y}", "h3"], [A, "/a/b", "h4"], [F, "/a/b"], [F, "/a/c"], [F, "/c/b"], [F, "/c/c"]]),
    case("h-longest", True, [[A, "/" + "/".join(["a"] * 20), "lit"], [A, "/" + "/".join("{%s}" % chr(97 + i) for i in range(20)), "all"], [F, "/" + "/".join(["a"] * 20)], [F, "/" + "/".join(["a"] * 19 + ["b"])], [F, "/" + "/".join(["a"] * 19)]]),
]
for i, a in enumerate([(40, ["a", "b"], 3, .4), (200, ["a", "b"], 5, .3), (600, ["a", "b", "c"], 6, .3), (1000, ["a", "b", "c", "d", "1"], 5, .4)]):
    tests.append(case(f"h-rand-{i}", True, rand(rng, *a)))
words = ["".join(rng.choices("abcdefghij0123", k=4)) for _ in range(30)]
tests.append(case("h-large", True, rand(rng, 2600, words, 5, .6, .3)))
tests.append(case("h-large-flat", True, [[A, f"/api/r{i}/{{id}}", f"h{i}"] for i in range(800)] + [[F, f"/api/r{rng.randrange(850)}/{i}"] for i in range(800)]))
(here / "tests.json").write_text(json.dumps(tests, separators=(",", ":")) + "\n")
print(len(tests), "tests")
