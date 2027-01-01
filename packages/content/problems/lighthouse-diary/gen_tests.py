"""Regenerates tests.json deterministically from the Python reference solution, cross-checked
against the regular expression engine."""
import json, random, re, importlib.util, pathlib

here = pathlib.Path(__file__).parent
spec = importlib.util.spec_from_file_location("solution", here / "solution.py")
mod = importlib.util.module_from_spec(spec); spec.loader.exec_module(mod)

def brute(lines, text, any_case, whole_line, leave_out):
    pattern = re.compile(re.escape(text), re.IGNORECASE if any_case else 0)
    hits = {i for i, line in enumerate(lines) if (pattern.fullmatch if whole_line else pattern.search)(line)}
    return [line for i, line in enumerate(lines) if (i in hits) ^ leave_out]


def case(id, hidden, lines, text, any_case, whole_line, leave_out, explanation=None):
    assert 1 <= len(lines) <= 10**4 and sum(map(len, lines)) <= 10**6, id
    assert all(len(s) <= 1000 and all(" " <= c <= "~" for c in s) for s in lines + [text]), id
    args = [lines, text, any_case, whole_line, leave_out]
    got = mod.Solution().search(list(lines), *args[1:])
    assert got == brute(*args), id
    t = {"id": id, "hidden": hidden, "ctorArgs": [], "calls": [{"method": "search", "args": args}], "expected": [got]}
    if explanation: t["explanation"] = explanation
    return t


def rand(rng, n, longest, letters):
    return ["".join(rng.choice(letters) for _ in range(rng.randint(0, longest))) for _ in range(n)]


rng = random.Random(1201)
diary = ["Fog at dawn", "Lamp lit", "fog", "Two boats, no fog", "Lamp out"]
odd = ["ababa", "aba", "ABA", "a.a", "", " aba", "aba ", "abba", "[aba]", "Ab a", "a\\a"]
tests = [
    case("s1", False, diary, "fog", False, False, False,
         "\"Fog at dawn\" has a capital F, which is a different letter as long as `anyCase` is off."),
    case("s2", False, diary, "fog", True, False, True,
         "Three lines contain the word when capitals do not matter. The other two are returned."),
    case("s3", False, ["lamp out", "Lamp out", "Lamp out at 5", "Lamp"], "Lamp out", False, True, False,
         "Only the second line is exactly the text. The first has a small l, the third goes on, and the last is too short."),
    case("h-empty-text", True, odd, "", False, False, False),
    case("h-empty-text-whole", True, odd, "", True, True, False),
    case("h-dot", True, odd, "a.a", False, False, False),
    case("h-symbols", True, ["a[b", "A{B", "a{b", "a@b", "a`b", "a|b", "a\\b"], "A[B", True, False, False),
    case("h-none-left", True, odd, "", False, False, True),
]
for i in range(8):
    any_case, whole_line, leave_out = bool(i & 1), bool(i & 2), bool(i & 4)
    tests.append(case(f"h-odd-{i}", True, odd, "aBa" if any_case else "aba", any_case, whole_line, leave_out))
    for _ in range(300):
        case("check", True, rand(rng, 12, 5, "aAb. "), rand(rng, 1, 3, "aAb. ")[0], any_case, whole_line, leave_out)
tests.append(case("h-rand", True, rand(rng, 200, 30, "abAB. "), "Ab", True, False, True))
tests.append(case("h-near-miss", True, ["a" * 1000] * 20 + ["a" * 499 + "B" + "a" * 500], "A" * 499 + "b", True, False, False))
tests.append(case("h-many-lines", True, rand(rng, 10**4, 5, "abAB"), "bA", True, False, False))
(here / "tests.json").write_text(json.dumps(tests, separators=(",", ":")) + "\n")
print(len(tests), "tests")
