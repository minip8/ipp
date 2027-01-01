"""Regenerates tests.json deterministically from the Python reference solution, cross-checked
against a version that finds blocks by counting braces and checks every line against every folded block."""
import json, random, re, importlib.util, pathlib

here = pathlib.Path(__file__).parent
spec = importlib.util.spec_from_file_location("solution", here / "solution.py")
mod = importlib.util.module_from_spec(spec); spec.loader.exec_module(mod)

LINE = re.compile(r"[a-z0-9 ]*\{?| *\}")


def brute(lines, ops):
    spans, out = {}, []
    for i, l in enumerate(lines):
        if "{" in l:
            text = [x.count("{") - x.count("}") for x in lines[i:]]
            spans[i] = next(i + k for k in range(len(text)) if sum(text[:k + 1]) == 0)
    shut = set()
    for op, *a in ops:
        seen = [i for i in range(len(lines)) if not any(h < i <= spans[h] for h in shut)]
        if op == "blocks": out.append([[h + 1, e + 1] for h, e in spans.items()])
        elif op == "render": out.append([f"{k + 1} {'|' if i not in spans else '+' if i in shut else '-'} {lines[i]}" for k, i in enumerate(seen)])
        else:
            i = seen[a[0] - 1] if a[0] <= len(seen) else None
            ok = i in spans and (i in shut) == (op == "unfold")
            if ok: shut ^= {i}
            out.append(ok)
    return out


def case(id, hidden, lines, ops, explanation=None):
    assert 1 <= len(lines) <= 2000 and all(len(l) <= 60 and LINE.fullmatch(l) for l in lines), id
    depth = 0
    for l in lines:
        depth += l.count("{") - l.count("}")
        assert depth >= 0, id
    assert depth == 0 and len(ops) <= 1000 and all(1 <= a <= 10**9 for _, *r in ops for a in r), id
    assert sum(o[0] == "render" for o in ops) <= 50 and sum(o[0] == "blocks" for o in ops) <= 50, id
    o = mod.PatternView(list(lines))
    got = [getattr(o, op)(*a) for op, *a in ops]
    if len(lines) <= 150: assert got == brute(lines, ops), id
    t = {"id": id, "hidden": hidden, "ctorArgs": [lines], "calls": [{"method": op, "args": a} for op, *a in ops], "expected": got}
    if explanation: t["explanation"] = explanation
    return t


WORDS = ["knit", "purl", "slip 1", "yarn over", "turn", "k2 p2", "", "join"]


def pattern(rng, n, p_open, p_close):
    """About n lines, then whatever is needed to close all blocks."""
    lines, depth = [], 0
    for _ in range(n):
        r = rng.random()
        if r < p_open: lines.append("  " * min(depth, 12) + f"repeat {rng.randint(2, 9)} " + "{"); depth += 1
        elif r < p_open + p_close and depth: depth -= 1; lines.append("  " * min(depth, 12) + "}")
        else: lines.append("  " * min(depth, 12) + rng.choice(WORDS))
    for d in range(depth - 1, -1, -1): lines.append("  " * min(d, 12) + "}")
    return lines


def play(rng, lines, n, renders, p_fold):
    """Mostly aims at visible headers, so that most calls change something."""
    view, ops = mod.PatternView(list(lines)), []
    at = set(rng.sample(range(n), renders))
    for k in range(n):
        if k in at: ops.append(("render",)); continue
        op = "fold" if rng.random() < p_fold else "unfold"
        shown = view.render()
        good = [i + 1 for i, s in enumerate(shown) if s.split(" ")[1] == ("-" if op == "fold" else "+")]
        m = rng.choice(good) if good and rng.random() < 0.8 else rng.randint(1, len(shown) + 2)
        getattr(view, op)(m); ops.append((op, m))
    return ops + [("blocks",)]


rng = random.Random(522)
for _ in range(800):
    l = pattern(rng, rng.randint(1, 12), 0.35, 0.3)
    case("small", True, l, play(rng, l, 10, 4, 0.6))

SAMPLE = ["cast on 40", "body {", "  knit", "  repeat 5 {", "    purl", "  }", "}", "cast off"]
R = ("render",)
nest = ["a {", "b {", "c {", "x", "}", "}", "}"]
deep = ["{"] * 1000 + ["}"] * 1000
tests = [
    case("s1", False, SAMPLE, [("blocks",), ("fold", 4), R, ("fold", 2), R, ("fold", 3), ("unfold", 2), R],
         "Folding line 2 hides the inner block too, which is still folded when line 2 is unfolded."),
    case("s2", False, ["sleeve {", "  knit", "}", "collar {", "}"], [("fold", 1), ("fold", 2), R, ("unfold", 1), R, ("blocks",)],
         "With the sleeve folded, the collar is visible line 2. A block may have nothing between its header and its closing line."),
    case("s3", False, ["edge {", "  purl", "}"], [("unfold", 1), ("fold", 2), ("fold", 3), ("fold", 4), ("fold", 1), ("fold", 1), ("fold", 2), R],
         "Line 1 is not folded at first, line 2 is no header, a closing line cannot be folded, and there is no line 4. The fifth call folds the block, so the sixth finds it folded and the seventh finds only one visible line."),
    case("h-no-blocks", True, ["", " ", "knit"], [("blocks",), ("fold", 1), ("unfold", 3), ("fold", 10**9), R]),
    case("h-inner-first", True, nest, [("fold", 3), ("fold", 2), ("fold", 1), R, ("unfold", 1), R, ("unfold", 2), R, ("unfold", 3), R]),
    case("h-outer-first", True, nest, [("fold", 1), ("unfold", 1), ("fold", 2), ("fold", 1), ("unfold", 1), R, ("unfold", 2), R]),
    case("h-neighbours", True, ["a {", "}", "b {", "}", "{", "}", "end"], [("fold", 5), ("fold", 3), ("fold", 1), R, ("unfold", 2), R, ("fold", 4), ("unfold", 5), R]),
    case("h-spaces", True, ["   {", "", "     }", "  knit  "], [R, ("fold", 1), R, ("blocks",)]),
]
for i, (n, o, c, k, r, p) in enumerate([(20, 0.3, 0.3, 40, 15, 0.6), (60, 0.35, 0.3, 120, 12, 0.7), (100, 0.2, 0.2, 200, 12, 0.5), (110, 0.4, 0.35, 300, 10, 0.6)]):
    l = pattern(rng, n, o, c)
    tests.append(case(f"h-rand-{i}", True, l, play(rng, l, k, r, p)))
tests.append(case("h-deep", True, deep, [("blocks",)] + [("fold", k) for k in range(1000, 800, -1)] + [("fold", 1), R, ("unfold", 1), ("unfold", 800), ("unfold", 801), ("unfold", 802), ("fold", 700), ("fold", 701)]
                  + [("unfold", 700), ("fold", 400), R]))
l = pattern(rng, 1800, 0.25, 0.25)
tests.append(case("h-large", True, l, play(rng, l, 900, 1, 0.55)))
(here / "tests.json").write_text(json.dumps(tests, separators=(",", ":")) + "\n")
print(len(tests), "tests")
