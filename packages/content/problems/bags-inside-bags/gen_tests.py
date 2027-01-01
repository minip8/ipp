"""Regenerates tests.json deterministically from the Python reference solution, cross-checked
against finding the partner of every parenthesis by counting."""
import json, random, importlib.util, pathlib, string

here = pathlib.Path(__file__).parent
spec = importlib.util.spec_from_file_location("solution", here / "solution.py")
mod = importlib.util.module_from_spec(spec); spec.loader.exec_module(mod)
ALNUM = string.ascii_letters + string.digits


def brute(text):
    s = text.strip(" ")
    depth = [s[:i].count("(") - s[:i].count(")") for i in range(len(s) + 1)]
    if not s or s[0] != "(" or depth[-1] != 0 or any(d <= 0 for d in depth[1:-1]): return []
    out = []
    for p in range(len(s)):
        if s[p] != "(": continue
        end = next(q for q in range(p + 1, len(s)) if depth[q + 1] == depth[p])
        flat = ""  # the contents, with each inner bag replaced by its number
        for q in range(p + 1, end):
            if s[q] == "(" and depth[q] == depth[p] + 1: flat += f" #{s[:q].count('(')} "
            elif depth[q] == depth[p] + 1 and s[q] != ")": flat += s[q]
        out.append(flat.replace(",", " ").split())
    return out


def case(id, hidden, text, explanation=None):
    assert len(text) <= 10**5 and set(text) <= set(ALNUM + ", ()"), id
    got = mod.Solution().unpack(text)
    if len(text) <= 1500: assert got == brute(text), id
    t = {"id": id, "hidden": hidden, "ctorArgs": [], "calls": [{"method": "unpack", "args": [text]}], "expected": [got]}
    if explanation: t["explanation"] = explanation
    return t


def rand(rng, steps, p_open, p_close):
    """A valid note."""
    s, depth = "(", 1
    for _ in range(steps):
        r = rng.random()
        if r < p_open: s += "("; depth += 1
        elif r < p_open + p_close and depth > 1: s += ")"; depth -= 1
        elif r < 0.75: s += rng.choice([",", " ", ", ", ", ", " ,,"])
        else: s += "".join(rng.choice(ALNUM) for _ in range(rng.randint(1, 4)))
    return s + ")" * depth


rng = random.Random(21)
for _ in range(20000):
    case("small", True, "".join(rng.choice("(()),, a1") for _ in range(rng.randint(0, 9))))
    case("small", True, "(" + "".join(rng.choice("(()), a") for _ in range(rng.randint(0, 9))) + ")")

tests = [
    case("s1", False, "(tent, (pegs, mallet), rope)", "The backpack is bag 0. It holds the tent, bag 1 and the rope; bag 1 holds the pegs and the mallet."),
    case("s2", False, "(,map 2 , ((),torch(7b)),, )",
         "Bag 0 holds map, 2 and bag 1. Bag 1 holds the empty bag 2, the torch and bag 3, which holds 7b. The extra commas add nothing."),
    case("s3", False, "(soap, (towel)) (comb)", "There are two outermost bags, so the note is not valid."),
    case("h-empty-text", True, ""),
    case("h-empty-bag", True, "  ()  "),
    case("h-only-separators", True, "(, ,,  ,)"),
    case("h-no-bag", True, "knife, fork"),
    case("h-wrong-order", True, ")a("),
    case("h-missing-close", True, "(a, (b, c), (d)"),
    case("h-extra-close", True, "(a, (b)), c)"),
    case("h-comma-after", True, "(a, b),"),
    case("h-thing-before", True, "x(a, b)"),
    case("h-no-separators", True, "(a(b)c(((d)e))f)"),
    case("h-rand-mixed", True, rand(rng, 300, 0.15, 0.13)),
    case("h-rand-flat", True, rand(rng, 400, 0.25, 0.3)),
    case("h-rand-broken", True, rand(rng, 200, 0.2, 0.15)[:-1]),
    case("h-large", True, rand(rng, 7000, 0.12, 0.11)),
    case("h-deep", True, "(" * 8000 + ")" * 8000),
    case("h-deep-unclosed", True, "(a" * 20000 + ")" * 19999),
]
(here / "tests.json").write_text(json.dumps(tests, separators=(",", ":")) + "\n")
print(len(tests), "tests")
