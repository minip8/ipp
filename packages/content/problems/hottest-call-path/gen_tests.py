"""Regenerates tests.json deterministically from the Python reference solution, cross-checked
against counting whole paths."""
import json, random, importlib.util, pathlib

here = pathlib.Path(__file__).parent
spec = importlib.util.spec_from_file_location("solution", here / "solution.py")
mod = importlib.util.module_from_spec(spec); spec.loader.exec_module(mod)

def brute(trace):
    stack, count, first = [], {}, {}
    for line in trace:
        if line[0] == ">":
            stack.append(line[2:]); p = tuple(stack)
            count[p] = count.get(p, 0) + 1; first.setdefault(p, len(first))
        else: assert stack.pop() == line[2:]
    assert not stack
    return list(max(count, key=lambda p: (count[p], len(p), -first[p])))


def case(id, hidden, trace, explanation=None):
    got = mod.Solution().hottestPath(list(trace))
    if len(trace) <= 4000: assert got == brute(trace), id
    t = {"id": id, "hidden": hidden, "ctorArgs": [], "calls": [{"method": "hottestPath", "args": [trace]}], "expected": [got]}
    if explanation: t["explanation"] = explanation
    return t


def rand(rng, n, names, deepest, p_in=0.5):
    out, stack = [], []
    while len(out) + len(stack) < n:
        if stack and (len(stack) == deepest or rng.random() > p_in): out.append("< " + stack.pop())
        else: stack.append(rng.choice(names)); out.append("> " + stack[-1])
    return out + ["< " + s for s in reversed(stack)]


calls = lambda s: [("> " if c.isupper() else "< ") + c.lower() for c in s]  # "ABba": a calls b
rng = random.Random(8)
tests = [
    case("s1", False, ["> main", "> load", "< load", "> draw", "> load", "< load", "< draw", "> draw", "> load", "< load", "< draw", "< main"],
         "main, draw and main, draw, load are both entered twice; the longer one wins."),
    case("s2", False, ["> f", "> f", "< f", "< f", "> f", "< f"], "The path f is entered twice, and f, f only once."),
    case("s3", False, ["> a", "< a", "> b", "< b"], "Both paths are entered once and are equally long; a came first."),
    case("h-one", True, calls("Aa")),
    case("h-same-function", True, calls("ACcaBCcbACcaBb")),
    case("h-first-entry", True, calls("ACcBbaABbCca")),
    case("h-many-roots", True, calls("AaBbCcBb")),
    case("h-prefix-names", True, ["> a", "> bc", "< bc", "< a", "> ab", "> c", "< c", "< ab", "> ab", "> c", "< c", "< ab"]),
]
for i, (n, k, deep) in enumerate([(20, 2, 3), (100, 3, 5), (600, 4, 10), (2000, 2, 50), (4000, 26, 4)]):
    tests.append(case(f"h-rand-{i}", True, rand(rng, n, [chr(97 + j) for j in range(k)], deep)))
tests.append(case("h-large", True, rand(rng, 12000, ["get", "put", "run"], 12)))
deep = ["f"] * 999
tests.append(case("h-deep", True, ["> f"] * 999 + ["> g", "< g"] * 4000 + ["< f"] * 999))
(here / "tests.json").write_text(json.dumps(tests, separators=(",", ":")) + "\n")
print(len(tests), "tests")
