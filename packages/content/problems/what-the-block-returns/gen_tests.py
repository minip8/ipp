"""Regenerates tests.json deterministically from the Python reference solution, cross-checked
against a version that lists the parts of every type by path and replaces placeholders in the text."""
import json, random, re, importlib.util, pathlib

here = pathlib.Path(__file__).parent
spec = importlib.util.spec_from_file_location("solution", here / "solution.py")
mod = importlib.util.module_from_spec(spec); spec.loader.exec_module(mod)


def table(types):
    """path -> ("plain" | "hole" | "tuple", text, number of parts), for all types of a block."""
    out = {}
    def add(path, text):
        if text[0] != "(":
            out[path] = ("hole" if text[0].isupper() else "plain", text, 0); return
        cuts = [0] + [i for i in range(len(text)) if text[i] == "," and text[:i].count("(") - text[:i].count(")") == 1] + [len(text) - 1]
        for k, (a, b) in enumerate(zip(cuts, cuts[1:])): add(path + (k,), text[a + 1:b])
        out[path] = ("tuple", text, len(cuts) - 1)
    for i, t in enumerate(types): add((i,), t)
    return out


def brute(inputs, output, given):
    if len(inputs) != len(given): return "error: count"
    want, got, holes = table(inputs), table(given), {}
    for path in sorted(want):  # a tuple's path sorts before its parts
        kind, text, size = want[path]
        if kind == "hole":
            holes.setdefault(text, got[path][1])
            if holes[text] != got[path][1]: return "error: conflict"
        elif (kind, size) != (got[path][0], got[path][2]) or kind == "plain" and text != got[path][1]:
            return "error: mismatch"
    if set(re.findall(r"[A-Z]\d*", output)) - set(holes): return "error: unbound"
    return re.sub(r"[A-Z]\d*", lambda m: holes[m.group()], output)


def case(id, hidden, inputs, output, given, explanation=None):
    got = mod.Solution().returnType(list(inputs), output, list(given))
    assert len(got) <= 10**5 and sum(map(len, inputs + given)) + len(output) <= 10**5, id
    if sum(map(len, inputs + given)) <= 4000: assert got == brute(inputs, output, given), id
    seen.append(got)
    t = {"id": id, "hidden": hidden, "ctorArgs": [], "calls": [{"method": "returnType", "args": [inputs, output, given]}], "expected": [got]}
    if explanation: t["explanation"] = explanation
    return t


PLAIN = ["number", "text", "flag", "num", "date"]


def rand_type(rng, depth, holes, wide=3):
    if depth and rng.random() < 0.6:
        return "(" + ",".join(rand_type(rng, depth - 1, holes, wide) for _ in range(rng.randint(1, wide))) + ")"
    return rng.choice(holes) if holes and rng.random() < 0.6 else rng.choice(PLAIN)


def rand(rng, n, depth, holes, damage, wide=3):
    """A block and given types that fit it, apart from `damage` small changes."""
    inputs = [rand_type(rng, depth, holes, wide) for _ in range(n)]
    means = {h: rand_type(rng, 2, []) for h in holes}
    fill = lambda m: means[m.group()]
    given = [re.sub(r"[A-Z]\d*", fill, t) for t in inputs]
    for _ in range(damage):
        i = rng.randrange(n); word = rng.choice(list(re.finditer(r"[a-z]+", given[i])))
        given[i] = given[i][:word.start()] + rng.choice(["text", "(text)", "flag,flag" if given[i][0] == "(" else "flag"]) + given[i][word.end():]
    used = sorted(set(re.findall(r"[A-Z]\d*", "".join(inputs)))) or [""]
    return inputs, rand_type(rng, depth, [h for h in used if h] if rng.random() < 0.8 else holes), given


seen = []
rng = random.Random(27)
deep = lambda inner, n: "(" * n + inner + ")" * n
tests = [
    case("s1", False, ["A", "(A,B)"], "(B,(A,flag))", ["number", "(number,(text,text))"], "A stands for number and B for the whole tuple (text,text)."),
    case("s2", False, ["(A,A)", "number"], "A", ["(text,flag)", "text"],
         "A stands for text when it meets flag. That comes before the second input, which does not fit either."),
    case("s3", False, ["A", "(text,B2)"], "(A,B)", ["flag", "(text,number)"], "Both inputs fit, but B is not the same placeholder as B2 and has no type."),
    case("h-no-inputs", True, [], "(number,text)", []),
    case("h-no-inputs-unbound", True, [], "A", []),
    case("h-count-first", True, ["number", "A"], "B", ["text"]),
    case("h-one-part", True, ["(number)"], "text", ["number"]),
    case("h-one-part-kept", True, ["(A)", "B"], "((B),A)", ["((number))", "(number)"]),
    case("h-size-before-parts", True, ["(A,A)"], "A", ["(number,text,flag)"]),
    case("h-longer-pattern", True, ["(A,B,number)"], "A", ["(text,flag)"]),
    case("h-similar-names", True, ["A", "A1", "A10", "T"], "(A10,(A1,A),T,A1)", ["number", "text", "(flag,num)", "a"]),
    case("h-word-prefix", True, ["(num,A)"], "A", ["(number,text)"]),
    case("h-plain-gets-tuple", True, ["number"], "number", ["(number)"]),
    case("h-conflict-in-depth", True, ["((A,(B,A)),B)"], "B", ["((text,(flag,text)),(flag))"]),
    case("h-mismatch-before-unbound", True, ["A", "text"], "Z", ["text", "flag"]),
    case("h-deep", True, [deep("A", 99), "A"], deep("A", 50), [deep("(text,flag)", 99), "(text,flag)"]),
]
for i, a in enumerate([(3, 2, ["A", "B"], 0), (6, 3, ["A", "B", "C3"], 0), (8, 3, ["A", "A1", "B"], 1), (20, 3, ["A", "B", "C", "D7"], 1),
                       (40, 4, [f"T{k}" for k in range(12)], 0), (30, 4, ["K", "K0", "K00"], 2)]):
    tests.append(case(f"h-rand-{i}", True, *rand(rng, *a)))
for _ in range(3000):  # not written out: only compares the two versions
    b = rand(rng, rng.randint(1, 4), rng.randint(0, 3), ["A", "B", "A1"][:rng.randint(1, 3)], rng.randint(0, 2))
    case("check", True, *b)
assert {s for s in seen if s.startswith("error")} == {"error: " + e for e in ("count", "mismatch", "conflict", "unbound")}
big = "(" + ",".join(rand_type(rng, 3, []) for _ in range(120)) + ")"
tests.append(case("h-big-type", True, ["A"] + ["(B,A)"] * 8, "(" + ",".join(["A", "B"] * 15) + ")", [big] + [f"(date,{big})"] * 8))
tests.append(case("h-large", True, *rand(rng, 700, 4, [f"T{k}" for k in range(300)], 0)))
(here / "tests.json").write_text(json.dumps(tests, separators=(",", ":")) + "\n")
print(len(tests), "tests", [t["expected"][0][:20] for t in tests])
