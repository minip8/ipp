"""Regenerates tests.json deterministically from the Python reference solution, cross-checked
against one flat log of versions that is scanned for every question."""
import json, random, importlib.util, pathlib

here = pathlib.Path(__file__).parent
spec = importlib.util.spec_from_file_location("solution", here / "solution.py")
mod = importlib.util.module_from_spec(spec); spec.loader.exec_module(mod)

def brute(people, calls):
    log, gone, made, out = [], set(), 0, []  # log rows: (id, author, name, oils)
    rows = lambda id: [] if id in gone else [r for r in log if r[0] == id]
    latest = lambda: [rows(i)[-1] for i in range(1, made + 1) if rows(i)]
    taken = lambda name, id: any(r[2].upper() == name.upper() and r[0] != id for r in latest())
    for method, a in calls:
        if method == "show":
            r = [None] + rows(a[0])
            row = (r[-1] if a[1] == 0 else r[a[1]]) if len(r) > max(1, a[1]) or (len(r) > 1 and a[1] == 0) else None
            out.append([row[1], row[2]] + row[3] if row else [])
        elif method == "search":
            hits = [r for r in latest() if a[0].upper() in [o.upper() for o in r[3]]]
            out.append([r[0] for n in range(1, 11) for r in hits if len(r[3]) == n])
        elif method == "add":
            if a[0] in people and not taken(a[1], 0):
                made += 1; log.append((made, a[0], a[1], a[2])); out.append(made)
            else: out.append(-1)
        elif method == "remove":
            ok = a[0] in people and bool(rows(a[1]))
            if ok: gone.add(a[1])
            out.append(ok)
        else:
            r = rows(a[1])
            if method == "edit": new = (a[2], a[3]) if r else None
            else: new = r[a[2] - 1][2:] if 1 <= a[2] <= len(r) else None
            if a[0] in people and new and not taken(new[0], a[1]):
                log.append((a[1], a[0], *new)); out.append(len(r) + 1)
            else: out.append(-1)
    return out


def case(id, hidden, people, calls, explanation=None):
    o = mod.ScentBook(list(people))
    got = [getattr(o, m)(*json.loads(json.dumps(a))) for m, a in calls]
    if len(calls) <= 400: assert got == brute(people, calls), id
    t = {"id": id, "hidden": hidden, "ctorArgs": [people], "calls": [{"method": m, "args": a} for m, a in calls], "expected": got}
    if explanation: t["explanation"] = explanation
    return t


OILS = ["Rose", "Cedar", "Lime", "Musk", "Amber", "Pine", "Fig", "Iris", "Sea Salt", "Clove", "Oud", "Mint"]

def spell(rng, s):
    return rng.choice([s, s, s.lower(), s.upper(), s.swapcase()])


def rand(rng, n, names, weights, strangers=0.05):
    people, calls, made = ["Ines", "Tom", "Bo"], [], 1
    for _ in range(n):
        m = rng.choices(["add", "edit", "remove", "show", "search", "restore"], weights)[0]
        who = rng.choice(["tom", "Zed"]) if rng.random() < strangers else rng.choice(people)
        id = rng.randint(0 if rng.random() < 0.1 else 1, made)
        name = spell(rng, rng.choice(names))
        oils = [spell(rng, o) for o in rng.sample(OILS, rng.randint(1, 4))]
        if m == "add": calls.append((m, [who, name, oils])); made = min(made + 1, len(names) + 3)
        elif m == "edit": calls.append((m, [who, id, name, oils]))
        elif m == "remove": calls.append((m, [who, id]))
        elif m == "show": calls.append((m, [id, rng.randint(0, 5)]))
        elif m == "search": calls.append((m, [spell(rng, rng.choice(OILS))]))
        else: calls.append((m, [who, id, rng.randint(0, 4)]))
    return people, calls


def label(i):
    return "No " + "".join(chr(97 + int(d)) for d in str(i))


rng = random.Random(80)
tests = [
    case("s1", False, ["Ines", "Tom"], [
        ("add", ["Ines", "Dusk", ["Cedar", "Rose"]]), ("add", ["Tom", "DUSK", ["Lime"]]), ("edit", ["Tom", 1, "Night", ["Cedar"]]),
        ("add", ["Tom", "dusk", ["Lime", "cedar"]]), ("search", ["CEDAR"]), ("restore", ["Ines", 1, 1]), ("remove", ["Ines", 2]),
        ("restore", ["Ines", 1, 1]), ("show", [1, 0]), ("show", [1, 2])],
        "Formula 1 cannot go back to the name Dusk while formula 2 has it. Once formula 2 is removed, the restore makes version 3, written by Ines."),
    case("s2", False, ["Bo"], [
        ("add", ["Bo", "Tide", ["Sea Salt", "Lime", "Mint"]]), ("add", ["Bo", "Moss", ["Pine", "Lime"]]), ("add", ["Bo", "Zest", ["lime", "Fig"]]),
        ("search", ["Lime"]), ("edit", ["Bo", 2, "Moss", ["Pine"]]), ("search", ["Lime"]), ("search", ["Rose"])],
        "Formulas 2 and 3 have two oils each and formula 1 has three. After the edit, the latest version of formula 2 has no lime."),
    case("s3", False, ["Ines"], [
        ("add", ["ines", "Calm", ["Iris"]]), ("add", ["Ines", "Calm", ["Iris"]]), ("edit", ["Ines", 1, "CALM", ["Iris"]]),
        ("remove", ["Ines", 1]), ("show", [1, 1]), ("add", ["Ines", "calm", ["Iris"]]), ("edit", ["Ines", 1, "Calm", ["Oud"]])],
        "\"ines\" is not a listed person, and the failed add uses up no id. A formula may keep its own name. After the removal the name is free, but id 1 is not given out again."),
    case("h-empty", True, ["Bo"], [("show", [1, 0]), ("search", ["Rose"]), ("remove", ["Bo", 1]), ("edit", ["Bo", 1, "A", ["Rose"]]), ("restore", ["Bo", 1, 1]), ("show", [0, 0])]),
    case("h-restore-range", True, ["Bo", "Cy"], [
        ("add", ["Bo", "A", ["Rose"]]), ("restore", ["Cy", 1, 0]), ("restore", ["Cy", 1, 2]), ("restore", ["Cy", 1, 1]), ("show", [1, 2]), ("show", [1, 1]),
        ("show", [1, 3]), ("restore", ["Di", 1, 1]), ("restore", ["Bo", 1, 10**9]), ("show", [1, 10**9]), ("show", [10**9, 0]), ("show", [1, 0])]),
    case("h-restore-frees-name", True, ["Bo"], [
        ("add", ["Bo", "A", ["Rose"]]), ("edit", ["Bo", 1, "B", ["Lime"]]), ("restore", ["Bo", 1, 1]), ("add", ["Bo", "b", ["Fig"]]), ("restore", ["Bo", 1, 2]),
        ("edit", ["Bo", 2, "a", ["Fig"]]), ("edit", ["Bo", 2, "c", ["Fig"]]), ("restore", ["Bo", 1, 2]), ("restore", ["Bo", 2, 1]), ("show", [1, 0]), ("show", [2, 0])]),
    case("h-swap-names", True, ["Bo"], [
        ("add", ["Bo", "A", ["Rose"]]), ("add", ["Bo", "B", ["Lime"]]), ("edit", ["Bo", 1, "B", ["Rose"]]), ("edit", ["Bo", 1, "T", ["Rose"]]),
        ("edit", ["Bo", 2, "A", ["Lime"]]), ("edit", ["Bo", 1, "B", ["Rose"]]), ("restore", ["Bo", 1, 1]), ("restore", ["Bo", 2, 1]), ("show", [1, 0]), ("show", [2, 0])]),
    case("h-spaces", True, ["Bo"], [("add", ["Bo", "Sea", ["Salt"]]), ("add", ["Bo", "Sea ", ["Sea Salt"]]), ("add", ["Bo", " sea", ["Salt "]]), ("add", ["Bo", "sea ", ["Salt"]]), ("search", ["salt"]), ("search", ["salt "]), ("show", [2, 1])]),
    case("h-removed-ids", True, ["Bo"], [
        ("add", ["Bo", "A", ["Fig"]]), ("add", ["Bo", "B", ["Fig"]]), ("remove", ["Bo", 1]), ("remove", ["Bo", 1]), ("remove", ["Al", 2]),
        ("add", ["Bo", "A", ["Fig"]]), ("remove", ["Bo", 3]), ("add", ["Bo", "C", ["Fig"]]), ("search", ["fig"]), ("show", [1, 0])]),
]
for i, (n, k, w) in enumerate([(40, 3, (3, 4, 1, 3, 2, 3)), (120, 5, (3, 4, 1, 3, 2, 4)), (250, 8, (3, 5, 2, 3, 2, 5)), (400, 25, (5, 5, 1, 3, 3, 4)), (400, 4, (2, 6, 1, 4, 1, 6))]):
    tests.append(case(f"h-rand-{i}", True, *rand(rng, n, [label(j) for j in range(k)], w)))
for i in range(300):  # checked against the scan only
    case(f"check-{i}", True, *rand(rng, 40, [label(j) for j in range(rng.randint(2, 6))], (3, 4, 1, 3, 2, 4)))
calls = [("add", ["Bo", label(i), [rng.choice(OILS[1:]), *(["Rose"] if i % 97 == 0 else [])]]) for i in range(1000)]
for i in range(1000):
    calls.append(rng.choice([("search", ["rose"]), ("search", ["Vetiver"]), ("edit", ["Bo", rng.randint(1, 1000), label(rng.randint(0, 1500)), ["Fig"]]), ("restore", ["Bo", rng.randint(1, 1000), 1])]))
tests.append(case("h-large", True, ["Bo"], calls))
(here / "tests.json").write_text(json.dumps(tests, separators=(",", ":")) + "\n")
print(len(tests), "tests")
