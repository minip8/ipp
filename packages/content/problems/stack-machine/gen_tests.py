"""Regenerates tests.json deterministically from the Python reference solution, cross-checked
against an independent token-by-token interpreter."""
import json, random, importlib.util, pathlib

here = pathlib.Path(__file__).parent
spec = importlib.util.spec_from_file_location("solution", here / "solution.py")
mod = importlib.util.module_from_spec(spec); spec.loader.exec_module(mod)
LIMIT = 2**20 - 1


def other(program):
    st = []
    try:
        for w in program.split(" "):
            if w.isdigit():
                st.append(int(w))
            elif w == "POP":
                st.pop()
            elif w == "DUP":
                st.append(st[-1])
            else:
                a, b = st.pop(), st.pop()
                st.append(a + b if w == "+" else a - b)
            if w != "POP" and not 0 <= st[-1] <= LIMIT:
                return -1
        return st[-1] if st else -1
    except IndexError:
        return -1


def case(id, hidden, program, explanation=None):
    got = mod.Solution().run(program)
    assert got == other(program), (id, got, other(program))
    t = {"id": id, "hidden": hidden, "ctorArgs": [], "calls": [{"method": "run", "args": [program]}], "expected": [got]}
    if explanation: t["explanation"] = explanation
    return t


def rand_program(rng, n, num_hi, fault=None):
    """A program that stays valid (it tracks the real stack and only picks legal instructions),
    with an optional fault: an instruction that breaks one rule, placed at the end."""
    words, st = [], []
    for _ in range(n):
        legal = ["num"]
        if st: legal += ["DUP", "POP"]
        if len(st) >= 2:
            if st[-1] + st[-2] <= LIMIT: legal.append("+")
            if st[-1] >= st[-2]: legal.append("-")
        w = rng.choice(legal + ["+", "-"] * (len(legal) > 3))
        if w not in legal:
            w = "num"
        if w == "num":
            v = rng.randint(0, num_hi); st.append(v); words.append(str(v))
        elif w == "DUP":
            st.append(st[-1]); words.append(w)
        elif w == "POP":
            st.pop(); words.append(w)
        else:
            a, b = st.pop(), st.pop(); st.append(a + b if w == "+" else a - b); words.append(w)
    if not st:
        words.append("1")
    if fault == "underflow":
        words += ["POP"] * (len(st) + 1)
    elif fault == "negative":
        words += ["1", "0", "-"]  # 0 - 1
    elif fault == "overflow":
        words += [str(LIMIT), "DUP", "+"]
    return " ".join(words)


rng = random.Random(37)
tests = [
    case("s1", False, "4 5 6 - 7 +", "6 - 5 = 1, then 1 + 7 = 8 on top of 4."),
    case("s2", False, "13 DUP 4 POP 5 DUP + DUP + -", "The last - computes 20 - 13 = 7."),
    case("s3", False, "5 6 + -", "After + the stack holds one element; - needs two."),
    case("s4", False, "3 DUP 5 - -", "The second - computes 2 - 3 = -1, which is out of range."),
    case("h-single", True, "0"),
    case("h-pop-empty", True, "POP"),
    case("h-dup-empty", True, "DUP"),
    case("h-ends-empty", True, "1 POP"),
    case("h-max", True, "1048575"),
    case("h-push-over", True, "1048576"),
    case("h-push-huge", True, "1000000000"),
    case("h-sum-over", True, "1048575 1 +"),
    case("h-sum-at-limit", True, "1048574 1 +"),
    case("h-minus-order", True, "1 10 -"),
    case("h-minus-zero", True, "7 7 -"),
    case("h-minus-negative", True, "10 1 -"),
    case("h-fail-then-more", True, "POP 1 2 +"),
    case("h-many-left", True, "1 2 3 4 5"),
]
for i, (n, hi, fault) in enumerate([(10, 9, None), (50, 100, None), (500, 1000, None), (500, 1000, "underflow"),
                                    (2000, 100000, "negative"), (2000, 100000, "overflow"), (8000, 1000, None)]):
    tests.append(case(f"h-rand-{i}", True, rand_program(rng, n, hi, fault)))
# Doubling up to 2^19, then (x + 1) - x.
words = ["1"] + ["DUP +"] * 19 + ["DUP 1 + -"]
tests.append(case("h-doubling", True, " ".join(words)))
big = " ".join(["1"] + ["2 +"] * 20000 + ["DUP", "-"])
tests.append(case("h-large", True, big))
(here / "tests.json").write_text(json.dumps(tests, separators=(",", ":")) + "\n")
print(len(tests), "tests")
