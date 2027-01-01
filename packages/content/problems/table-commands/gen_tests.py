"""Regenerates tests.json deterministically from the Python reference solution, cross-checked
against a version that matches whole command lines with regular expressions and replays the
commands before each select."""
import json, random, re, importlib.util, pathlib

here = pathlib.Path(__file__).parent
spec = importlib.util.spec_from_file_location("solution", here / "solution.py")
mod = importlib.util.module_from_spec(spec); spec.loader.exec_module(mod)

NUM, COND = r"-?[0-9]+", r"(\S+) (=|!=|<|<=|>|>=) (-?[0-9]+)"


def brute(commands):
    out = []
    for end, command in enumerate(commands):
        if command[0] != "select": continue
        name, columns, rows = command[1], None, []
        for c in commands[:end]:
            if c[1] != name: continue
            if c[0] == "create" and columns is None and len(c) > 2 and all(c[2:].count(x) == 1 for x in c[2:]): columns = c[2:]
            if c[0] == "insert" and columns and re.fullmatch(rf"( {NUM}){{{len(columns)}}}", "".join(" " + w for w in c[2:])):
                rows.append([int(w) for w in c[2:]])
        text = " ".join(command[2:])
        if columns is None or (text and not re.fullmatch(rf"where {COND}( and {COND})*", text)):
            out.append([]); continue
        for i in range(3, len(command), 4):
            column, op, value = command[i:i + 3]
            if column not in columns: rows = []
            rows = [r for r in rows if eval(f"{r[columns.index(column)]} {'==' if op == '=' else op} {int(value)}")]
        out.append(rows)
    return out


def case(id, hidden, lines, explanation=None):
    commands = [l.split() for l in lines]
    assert all(2 <= len(c) <= 40 for c in commands), id
    got = mod.Solution().run([list(c) for c in commands])
    if len(commands) <= 400: assert got == brute(commands), id
    t = {"id": id, "hidden": hidden, "ctorArgs": [], "calls": [{"method": "run", "args": [commands]}], "expected": [got]}
    if explanation: t["explanation"] = explanation
    return t


OPS = ["=", "!=", "<", "<=", ">", ">="]


def rand(rng, n, names, columns, top, selects, bad):
    lines, width = [], {}
    for _ in range(n):
        t, p = rng.choice(names), rng.random()
        if t not in width or p < 0.03:
            cols = rng.sample(columns, rng.randint(1, len(columns)))
            if rng.random() < bad: cols = rng.choice([[], cols + cols[:1]])
            elif t not in width: width[t] = cols
            words = ["create", t] + cols
        elif p < 1 - selects:
            words = ["insert", t] + [str(rng.randint(-top, top)) for _ in width[t]]
            if rng.random() < bad: words = rng.choice([words[:-1], words + ["1"], words[:-1] + [rng.choice(["-", "x", "4-", "--4", "3a"])]])
        else:
            words = ["select", t]
            for i in range(rng.choice([0, 1, 1, 2, 2, 3])):
                words += ["and" if i else "where", rng.choice(width[t]), rng.choice(OPS), str(rng.randint(-top, top))]
            if rng.random() < bad:
                at = rng.randrange(1, len(words))
                words[at:at + 1] = rng.choice([[], [words[at]] * 2, [rng.choice(["and", "where", "zz", "==", "=<", "-", "5"])]])
                if len(words) < 2: words.append("zz")
        lines.append(" ".join(words))
    return lines


rng = random.Random(21)
tests = [
    case("s1", False, ["create pets age weight", "insert pets 3 20", "insert pets 9 4", "insert pets 5",
                       "select pets where age > 2 and weight <= 10", "select pets where height > 2", "select pets"],
         "The row with a single value is ignored. Only the second pet is older than 2 and weighs at most 10. An unknown column gives an empty list, and a plain select gives all rows."),
    case("s2", False, ["create runs km", "create runs km hours", "insert runs 12", "insert runs 5", "insert runs 12", "insert runs 7 1", "select runs where km = 012", "select laps"],
         "The second create is ignored because the table exists, so a row has one value and \"7 1\" does not fit. Both equal rows with 12 are returned. There is no table laps."),
    case("s3", False, ["create t a b", "insert t -4 1", "insert t 2 -", "insert t 10 1", "select t where a < 9", "select t where a < 9 and", "select t where a < 9 or b = 1", "select t and a < 9"],
         "\"-\" is not a number, so that row is ignored. Of -4 and 10 only -4 is less than 9. The other three selects do not have the required form."),
    case("h-odd-names", True, ["create where and where", "insert where 1 2", "insert where 2 1", "select where where and = 1 and where = 2", "select where where where = 1", "select where and and = 1",
                               "create select select insert", "insert select 5 6", "select select where insert > 5", "select select where insert > 6"]),
    case("h-bad-creates", True, ["create a", "insert a", "select a", "create a x y x", "insert a 1 2 3", "select a", "create a x", "insert a 1", "create a x", "select a", "create b b", "insert b 0", "select b", "select a where b = 1"]),
    case("h-before-create", True, ["insert q 1", "select q", "create q v", "select q", "insert q 2", "select q", "select q where v != 2"]),
    case("h-operators", True, ["create n v"] + [f"insert n {v}" for v in (-10, -9, -1, 0, 1, 9, 10)] + [f"select n where v {op} {v}" for op in OPS + ["==", "<>", "!", "=>"] for v in ("-9", "0", "9", "10")]),
    case("h-numbers", True, ["create n v"] + [f"insert n {v}" for v in ("0", "-0", "000", "999999999", "-999999999", "-", "--1", "1-", "1-1", "a1", "1a", "=", "-0012")]
         + ["select n"] + [f"select n where v = {v}" for v in ("0", "-0", "-12", "0999999999", "--1", "-", "v", "1a") if len(v) <= 9]),
    case("h-broken-selects", True, ["create t a b", "insert t 1 2", "insert t 3 4"] + ["select t " + x for x in (
        "where", "where a", "where a =", "where a = 1", "where a = 1 and", "where a = 1 and b", "where a = 1 and b = ", "where a = 1 b = 2", "where a = 1 where b = 2", "a = 1", "and a = 1",
        "where a = b", "where 1 = a", "where a = 1 and and b = 2", "where a > 5 and zz = 1", "where a = 1 and b = 2", "where a >= 1 and a <= 3 and a != 1", "a", "where = 1 a", "where a > = 1")]),
]
for i, a in enumerate([(40, ["t"], ["a", "b"], 4, 0.5, 0.3), (120, ["t", "u"], ["a", "b", "c"], 6, 0.4, 0.25), (300, ["t", "u", "and"], ["a", "where", "and", "d"], 12, 0.3, 0.2), (400, ["p", "q", "r", "s"], ["a", "b"], 3, 0.15, 0.1)]):
    tests.append(case(f"h-rand-{i}", True, rand(rng, *a)))
cols = [f"c{i}" for i in range(20)]
tests.append(case("h-wide", True, ["create w " + " ".join(cols)] + ["insert w " + " ".join(str(rng.randint(0, 99)) for _ in cols) for _ in range(50)]
                  + ["select w where " + " and ".join(f"{c} {rng.choice(['>=', '!='])} {rng.randint(0, 12)}" for c in rng.sample(cols, 9)) for _ in range(20)]))
lines = ["create big id score"]
for i in range(700):
    lines.append(f"insert big {i} {rng.randint(-10**6, 10**6)}")
for _ in range(140):
    lo = rng.randint(-10**6, 10**6)
    lines.append(f"select big where score >= {lo} and score < {lo + 8000} and id != {rng.randrange(700)}")
tests.append(case("h-large", True, lines))
tests.append(case("h-many-tables", True, [f"create t{i} v" for i in range(400)] + [f"insert t{rng.randrange(440)} {rng.randint(0, 9)}" for _ in range(600)] + [f"select t{rng.randrange(440)} where v > 2" for _ in range(300)]))
(here / "tests.json").write_text(json.dumps(tests, separators=(",", ":")) + "\n")
print(len(tests), "tests")
