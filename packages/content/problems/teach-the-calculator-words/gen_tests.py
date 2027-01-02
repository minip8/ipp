"""Regenerates tests.json deterministically from the Python reference solution, cross-checked against a
machine without recursion that pastes meanings into the rest of the line, with a mark at the end of each."""
import json, random, re, importlib.util, pathlib

here = pathlib.Path(__file__).parent
spec = importlib.util.spec_from_file_location("solution", here / "solution.py")
mod = importlib.util.module_from_spec(spec); spec.loader.exec_module(mod)
BUILT_IN = ("dup", "swap", "drop")


def pasted(lines):
    """The answers, and the number of tokens carried out. Checks the bounds on numbers and depth."""
    words, out, steps = {}, [], 0
    for line in lines:
        m = re.fullmatch(r"([a-z]{1,10}) = (.+)", line)
        if m:
            assert m[1] not in BUILT_IN
            words[m[1]] = m[2]
            continue
        rest, st, err = line.split(" ")[::-1], [], None
        while rest and err is None:
            t = rest.pop()
            if t.startswith("end:"): continue
            steps += 1
            assert steps <= 2 * 10**5
            need = {"+": 2, "-": 2, "*": 2, "swap": 2, "dup": 1, "drop": 1}.get(t, 0)
            if len(st) < need: err = "empty"
            elif t in ("+", "-", "*"):
                st[-2:] = [eval(f"({st[-2]}) {t} ({st[-1]})")]
            elif t == "swap": st[-2:] = [st[-1], st[-2]]
            elif t == "dup": st += st[-1:]
            elif t == "drop": st = st[:-1]
            elif re.fullmatch(r"-?(0|[1-9]\d*)", t):
                assert abs(int(t)) <= 10**9 and t != "-0"
                st.append(int(t))
            else:
                assert re.fullmatch(r"[a-z]{1,10}", t), t
                marks = [r for r in rest if r.startswith("end:")]
                if t not in words: err = "unknown"
                elif "end:" + t in marks: err = "loop"
                else:
                    assert len(marks) < 300
                    rest += ["end:" + t] + words[t].split(" ")[::-1]
            assert all(abs(v) <= 10**15 for v in st[-2:])
        out.append(err or (str(st[0]) if len(st) == 1 else "left over" if st else "empty"))
    return out


def case(id, hidden, lines, explanation=None):
    assert 1 <= len(lines) <= 1000 and sum(map(len, lines)) <= 10**5
    got = mod.Solution().runLines(list(lines))
    assert got == pasted(lines), id
    t = {"id": id, "hidden": hidden, "ctorArgs": [], "calls": [{"method": "runLines", "args": [lines]}], "expected": [got]}
    if explanation: t["explanation"] = explanation
    return t


def rand(rng, n, names, longest):
    """Small numbers and short meanings. A name mostly uses later names, so that loops are not everywhere."""
    lines = []
    for _ in range(n):
        define = rng.random() < 0.45
        i = rng.randrange(len(names))
        later = names[i + 1:] if define and rng.random() < 0.93 else names
        body = []
        for _ in range(rng.randint(1, longest)):
            r = rng.random()
            if r < 0.45 or not later: body.append(str(rng.randint(-3, 9)))
            elif r < 0.6: body.append(rng.choice("+-*"))
            elif r < 0.75: body.append(rng.choice(BUILT_IN))
            else: body.append(rng.choice(later))
        lines.append((names[i] + " = " if define else "") + " ".join(body))
    return lines


rng = random.Random(5)
for _ in range(1500):  # more cross-checks than there are tests
    case("", True, rand(rng, 15, ["a", "b", "c", "d"], 5))

doubling = ["xa = 1 +"] + [f"x{chr(98 + i)} = x{chr(97 + i)} x{chr(97 + i)}" for i in range(13)]
def word(i): return "w" + chr(97 + i // 26) + chr(97 + i % 26)
chain = [f"{word(i)} = {word(i + 1)} 1 +" for i in range(299)] + [f"{word(299)} = 0", word(0)]
tests = [
    case("s1", False, ["square = dup *", "5 square 1 +", "fourth = square square", "3 fourth", "square = 2 *", "3 fourth", "a = 1 b", "a", "b = a", "a"],
         "5 * 5 + 1 = 26 and 3 to the fourth power is 81. Once square doubles, fourth gives 3 * 2 * 2. Then b has no meaning at first, and later a and b use each other."),
    case("s2", False, ["8 3 -", "8 3 swap -", "-4 dup *", "1 2 drop", "1 2", "1 drop", "+"],
         "8 - 3, then 3 - 8, then -4 times -4. The fourth line is left with 1. The fifth has two numbers left, the sixth none, and + finds none at all."),
    case("s3", False, ["up = 1 +", "up what", "0 up up up", "0 up what", "up = 1 up", "0 up"],
         "The first up needs a number below the 1 and finds none, before what is reached. Three times up is no loop, as each has ended before the next begins. In the end up uses itself."),
    case("h-one-number", True, ["0"]),
    case("h-only-definitions", True, ["a = a", "b = +"]),
    case("h-error-order", True, ["a = drop a", "1 a", "1 2 a", "b = nope", "1 drop drop b", "1 b drop drop", "a b", "b a", "1 a b"]),
    case("h-loop-never-reached", True, ["a = b", "b = a", "1 2 +", "drop a", "a = 5", "b", "b = b", "a", "b"]),
    case("h-name-ends-then-again", True, ["inc = 1 +", "two = inc inc", "four = two two", "0 four two inc", "inc = two", "0 four", "inc = -1 +", "0 four"]),
    case("h-after-an-error", True, ["a = 1 nope", "a", "nope = 2 +", "a", "nope = a", "a", "nope = 3 *", "a", "1 a +"]),
    case("h-big-numbers", True, ["k = 1000", "k k * k * k * k *", "-1000000000 1000000 *", "1000000000 dup 999999 * +", "-1000000000 -1000000000 -"]),
    case("h-replaced-while-short", True, ["a = 1", "a = 2 a", "a", "a = 7", "a a +", "a = a", "a", "a = -7", "a"]),
    case("h-deep", True, chain),
    case("h-doubling", True, doubling + ["0 xn", "xa = 2 -", "0 xn", "xm xn"]),
]
for i, (n, k, longest) in enumerate([(40, 5, 4), (150, 8, 6), (400, 12, 5), (1000, 20, 6)]):
    tests.append(case(f"h-rand-{i}", True, rand(rng, n, [chr(97 + j) * (1 + j % 3) for j in range(k)], longest)))
tests.append(case("h-long-line", True, ["add = +", "0 " + " ".join("7 add -3 +" for _ in range(7500)), "1 " + " ".join("dup" for _ in range(2000))]))
(here / "tests.json").write_text(json.dumps(tests, separators=(",", ":")) + "\n")
print(len(tests), "tests")
