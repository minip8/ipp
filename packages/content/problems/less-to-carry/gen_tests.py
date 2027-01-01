"""Regenerates tests.json deterministically from the Python reference solution, cross-checked
against small rewrites repeated until nothing changes, and by running the old and the new plan."""
import json, random, operator, importlib.util, pathlib

here = pathlib.Path(__file__).parent
spec = importlib.util.spec_from_file_location("solution", here / "solution.py")
mod = importlib.util.module_from_spec(spec); spec.loader.exec_module(mod)
OPS = {"=": operator.eq, "!=": operator.ne, "<": operator.lt, "<=": operator.le, ">": operator.gt, ">=": operator.ge}

# A node is [kind, words, child...]; each filter of this tree has one condition.
def tree(lines, schema):
    kind, *w = next(lines).split()
    if kind == "scan": return ["scan", w if len(w) > 1 else w + schema[w[0]]]
    if kind == "join": return ["join", w, tree(lines, schema), tree(lines, schema)]
    below = tree(lines, schema)
    if kind == "project": return ["project", w, below]
    for c in reversed(" ".join(w).split(" and ")): below = ["filter", c.split(), below]
    return below


def used(c): return {c[0]} if c[2].isdigit() else {c[0], c[2]}


def cols(n):
    """Columns in order, or None if the plan is not valid."""
    if n[0] == "scan": return n[1][1:] or None
    sides = [cols(b) for b in n[2:]]
    if None in sides: return None
    if n[0] == "project": return n[1] if n[1] and set(n[1]) <= set(sides[0]) else None
    if n[0] == "filter": return sides[0] if used(n[1]) <= set(sides[0]) else None
    return sides[0] + sides[1] if n[1][0] in sides[0] and n[1][1] in sides[1] else None


def sink(n):
    """One legal swap of a filter with what is below it; None if there is none."""
    if n[0] == "filter":
        c, b = n[1], n[2]
        if b[0] == "project": return ["project", b[1], ["filter", c, b[2]]]
        if b[0] == "join":
            for s in (2, 3):
                if used(c) <= set(cols(b[s])): return b[:s] + [["filter", c, b[s]]] + b[s + 1:]
        if b[0] == "filter":
            deep = b
            while deep[0] == "filter": deep = deep[2]
            moves = lambda x: any(used(x) <= set(cols(s)) for s in deep[2:])
            if deep[0] == "join" and moves(c) and not moves(b[1]): return ["filter", b[1], ["filter", c, b[2]]]
    for s in range(2, len(n)):
        new = sink(n[s])
        if new: return n[:s] + [new] + n[s + 1:]
    return None


def nodes(n): return [n] + [m for b in n[2:] for m in nodes(b)]


def text(n):
    if n[0] == "filter":
        cs = []
        while n[0] == "filter": cs.append(" ".join(n[1])); n = n[2]
        return ["filter " + " and ".join(cs)] + text(n)
    return [" ".join([n[0]] + n[1])] + [l for b in n[2:] for l in text(b)]


def brute(tables, plan):
    top = tree(iter(plan), {t.split()[0]: t.split()[1:] for t in tables})
    for _ in range(100000):
        new = sink(top)
        if not new: break
        top = new
    else: assert False
    want, changed = list(cols(top)), True
    while changed:
        changed = False
        for n in nodes(top):
            for c in n[1][1:] if n[0] == "scan" else n[1] if n[0] == "project" else []:
                old = n[1]; n[1] = [x for x in old if x != c]
                if cols(top) == want: changed = True
                else: n[1] = old
    return text(top)


def run(n, data, schema):
    if n[0] == "scan": return [{c: r[schema[n[1][0]].index(c)] for c in n[1][1:]} for r in data[n[1][0]]]
    rows = run(n[2], data, schema)
    if n[0] == "project": return [{c: r[c] for c in n[1]} for r in rows]
    if n[0] == "filter":
        a, op, b = n[1]
        return [r for r in rows if OPS[op](r[a], int(b) if b.isdigit() else r[b])]
    right = run(n[3], data, schema)
    return [{**l, **r} for l in rows for r in right if l[n[1][0]] == r[n[1][1]]]


def case(id, hidden, tables, plan, explanation=None, small=True):
    schema = {t.split()[0]: t.split()[1:] for t in tables}
    names = [c for cs in schema.values() for c in cs]
    assert 1 <= len(tables) <= 200 and len(schema) == len(tables) and len(names) == len(set(names)) <= 1000 and all(schema.values())
    assert all(w.isalpha() and w.islower() and len(w) <= 10 and w != "and" for w in names + list(schema))
    assert 1 <= len(plan) <= 1000 and sum(l.count(" and ") + 1 for l in plan if l.startswith("filter")) <= 1000
    lines = iter(plan); top = tree(lines, schema); assert next(lines, None) is None and cols(top)
    left, depth = [1], 0  # open places per level
    for l in plan:
        while not left[-1]: left.pop()
        left[-1] -= 1; depth = max(depth, len(left) - 1); left.append({"s": 0, "j": 2}.get(l[0], 1))
    assert depth <= 200
    scans = [l for l in plan if l.startswith("scan")]; assert len(scans) == len(set(scans)) and all(len(l.split()) == 2 for l in scans)
    for l in plan:
        w = l.split(); assert " ".join(w) == l
        if w[0] == "project": assert len(w[1:]) == len(set(w[1:]))
        if w[0] == "filter": assert all(len(c.split()) == 3 and c.split()[1] in OPS and (not c.split()[2].isdigit() or int(c.split()[2]) <= 10**9) for c in l[7:].split(" and "))
    got = mod.Solution().improve(list(tables), list(plan))
    if small:
        assert got == brute(tables, plan), (id, got, brute(tables, plan))
        r = random.Random(len(plan))
        for _ in range(3):
            data = {t: [[r.randint(0, 3) for _ in cs] for _ in range(r.randint(1, 4))] for t, cs in schema.items()}
            a, b = run(top, data, schema), run(tree(iter(got), schema), data, schema)
            assert [list(x.items()) for x in a] == [list(x.items()) for x in b], id
    t = {"id": id, "hidden": hidden, "ctorArgs": [], "calls": [{"method": "improve", "args": [tables, plan]}], "expected": [got]}
    if explanation: t["explanation"] = explanation
    return t


def word(i):
    s = ""
    for _ in range(3): s = chr(97 + i % 26) + s; i //= 26
    return s


def rand(rng, k, width, extra, two, most=3, top=5, chain=False):
    """k tables joined at random, with up to `extra` filters and projects above every node."""
    ids = rng.sample(range(26**3), k * (width + 1)); names = [word(i) + "x" for i in ids]
    schema = [(names[i * (width + 1)], names[i * (width + 1) + 1:][:rng.randint(1, width)]) for i in range(k)]

    def dress(lines, have):
        for _ in range(rng.randint(0, extra)):
            if rng.random() < 0.65:
                cs = []
                for _ in range(rng.randint(1, most)):
                    other = rng.choice(have) if rng.random() < two else str(rng.randint(0, top))
                    cs.append(f"{rng.choice(have)} {rng.choice(list(OPS))} {other}")
                lines = ["filter " + " and ".join(cs)] + lines
            else:
                have = rng.sample(have, rng.randint(max(1, len(have) * 2 // 3), len(have)))
                lines = ["project " + " ".join(have)] + lines
        return lines, have

    parts = [dress(["scan " + t], cs) for t, cs in schema]
    rng.shuffle(parts)
    while len(parts) > 1:
        i = 0 if chain else rng.randrange(len(parts) - 1)
        (a, ca), (b, cb) = parts[i], parts.pop(i + 1)
        parts[i] = dress([f"join {rng.choice(ca)} {rng.choice(cb)}"] + a + b, ca + cb)
    return [" ".join([t] + cs) for t, cs in schema], parts[0][0]


rng = random.Random(56)
for _ in range(1200):
    case("fuzz", True, *rand(rng, rng.randint(1, 4), rng.randint(1, 4), rng.randint(0, 3), rng.choice([0.2, 0.6])))

T = ["visits guest gate day fee", "passes holder bought level colour"]
tests = [
    case("s1", False, T, ["project level fee", "filter fee > 20 and day >= bought and level = 3", "join guest holder", "scan visits", "scan passes"],
         "fee > 20 uses only visits and level = 3 only passes; day >= bought uses both. Besides the result and the conditions, the join needs guest and holder."),
    case("s2", False, ["pots glaze height price"], ["project glaze", "filter price < 40", "project price glaze", "filter height > 7 and glaze != 2", "scan pots"],
         "All three conditions are checked at the scan, in the order of the given plan. After that nobody needs the price, so the lower project drops it."),
    case("s3", False, ["boats hull berth", "berths place length"], ["filter length > 9", "join berth place", "scan boats", "scan berths"],
         "There is no project, so the result has all four columns and every one of them has to be read."),
    case("h-scan-only", True, ["a b c d"], ["scan a"]),
    case("h-unused-tables", True, ["rows join", "filter scan project", "x y"], ["project project", "filter scan = 0", "scan filter"]),
    case("h-columns-alike", True, ["ab a", "a ab b"], ["project b", "filter a < ab and b = 1000000000 and a = ab and b = 1000000000", "join a ab", "scan ab", "scan a"]),
    case("h-stays-at-middle-join", True, ["p pa pb", "q qa qb", "r ra rb"],
         ["project rb", "filter pb < qb and ra != 3 and pb = rb", "join qa ra", "project qb qa pb", "join pa qa", "scan p", "scan q", "scan r"]),
    case("h-right-deep", True, ["p pa pb", "q qa qb", "r ra rb", "s sa sb"],
         ["project pa", "filter sb = qb", "filter sb > 1 and rb > pb", "join pa qa", "scan p", "filter qb = rb", "join qa ra", "scan q", "join ra sa", "scan r", "scan s"]),
]
for i, a in enumerate([(2, 4, 2, 0.3), (3, 5, 3, 0.5), (5, 5, 3, 0.5), (8, 6, 3, 0.6)]):
    tests.append(case(f"h-rand-{i}", True, *rand(rng, *a)))
tests.append(case("h-large", True, *rand(rng, 120, 7, 2, 0.5, 3, 10**9), small=False))
tests.append(case("h-large-chain", True, *rand(rng, 90, 6, 1, 0.5, 4, 10**9, True), small=False))
(here / "tests.json").write_text(json.dumps(tests, separators=(",", ":")) + "\n")
print(len(tests), "tests")
