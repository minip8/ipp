"""Regenerates tests.json deterministically from the Python reference solution, cross-checked
against plain lists and a copier that prints page by page."""
import json, random, importlib.util, pathlib

here = pathlib.Path(__file__).parent
spec = importlib.util.spec_from_file_location("solution", here / "solution.py")
mod = importlib.util.module_from_spec(spec); spec.loader.exec_module(mod)

def brute(copiers, calls):
    lines, out = [[] for _ in range(copiers)], []  # entries: (customer, wanted, printed)

    def page(line):
        c, wanted, printed = line.pop(0)
        if printed + 1 == wanted: return [c]
        line.insert(0, (c, wanted, printed + 1))
        return []

    for name, *a in calls:
        if name == "join":
            lines[a[0]].append((a[1], a[2], 0)); out.append(None)
        elif name == "change":
            left = False
            for line in lines:
                for i, (c, wanted, printed) in enumerate(line):
                    if c != a[0]: continue
                    left = printed >= a[1]
                    line[i:i + 1] = [] if left or a[1] > wanted else [(c, a[1], printed)]
                    if a[1] > wanted: line.append((c, a[1], printed))
                    break
            out.append(left)
        else:
            gone = []
            if name == "runAll":
                for line in lines:
                    if line: gone += page(line)
            else:
                for _ in range(a[1]):
                    if lines[a[0]]: gone += page(lines[a[0]])
            out.append(gone)
    return out


def case(id, hidden, copiers, calls, explanation=None):
    assert 1 <= copiers <= 10 and len(calls) <= 5 * 10**4
    o, got, inside = mod.CopyShop(copiers), [], set()
    for name, *a in calls:
        if name == "join": assert 0 <= a[0] < copiers and 0 <= a[1] <= 10**9 and 1 <= a[2] <= 10**9 and a[1] not in inside, id
        elif name == "change": assert 0 <= a[0] <= 10**9 and 0 <= a[1] <= 10**9
        elif name == "run": assert 0 <= a[0] < copiers and 1 <= a[1] <= 10**9
        r = getattr(o, name)(*a)
        got.append(r)
        if name == "join": inside.add(a[1])
        elif name == "change": inside -= {a[0]} if r else set()
        else: inside -= set(r)
    if sum(c[2] for c in calls if c[0] == "run") <= 10**5: assert got == brute(copiers, calls), id
    t = {"id": id, "hidden": hidden, "ctorArgs": [copiers], "calls": [{"method": c[0], "args": list(c[1:])} for c in calls], "expected": got}
    if explanation: t["explanation"] = explanation
    return t


def rand(rng, n, copiers, people, most, weights):
    """Runs the reference next to the generator to know who may join."""
    o, inside, calls = mod.CopyShop(copiers), set(), []
    for name in rng.choices(["join", "change", "run", "runAll"], weights, k=n):
        c = rng.randrange(people)
        if name == "join" and c in inside: name = "change"
        if name == "join": a = (rng.randrange(copiers), c, rng.randint(1, most)); inside.add(c)
        elif name == "change": a = (c, rng.randint(0, most))
        elif name == "run": a = (rng.randrange(copiers), rng.randint(1, min(2 * most, 10**9)))
        else: a = ()
        r = getattr(o, name)(*a)
        if name == "change" and r: inside.remove(c)
        if name in ("run", "runAll"): inside -= set(r)
        calls.append((name, *a))
    return copiers, calls


rng = random.Random(252)
J, C, R, A = "join", "change", "run", ("runAll",)
B = 10**9
tests = [
    case("s1", False, 2, [(J, 0, 11, 5), (J, 0, 12, 2), (J, 1, 13, 1), (R, 0, 3), (C, 11, 6), A, (R, 0, 3), (C, 11, 4), A],
         "Customer 11 moves behind 12 with 3 pages printed. The last run finishes 12 and brings 11 to 5 pages, which is enough for the new total of 4."),
    case("s2", False, 3, [(J, 2, 1, 1), (J, 0, 2, 1), (J, 1, 3, 2), (J, 2, 4, 1), A, A],
         "Customers 2 and 1 finish on the same page and are listed by copier: copier 0 first, then copier 2. The second page finishes 3 on copier 1 and 4 on copier 2."),
    case("s3", False, 1, [(J, 0, 5, 4), (J, 0, 6, 3), (J, 0, 7, 2), (C, 6, 1), (R, 0, 5), (C, 7, 2), (C, 9, 1), (R, 0, 100), (J, 0, 5, 1), (R, 0, 1)],
         "Customer 6 wants fewer pages and keeps the second place, so 5 pages finish 5 and 6. Customer 9 is not there. Customer 5 comes back later and starts from zero."),
    case("h-more-when-alone", True, 1, [(J, 0, 1, 3), (R, 0, 2), (C, 1, 5), (R, 0, 2), (R, 0, 1), (R, 0, 1)]),
    case("h-more-than-needed-now", True, 1, [(J, 0, 1, 10), (J, 0, 2, 4), (R, 0, 7), (C, 1, 9), (R, 0, 2), (R, 0, 4)]),
    case("h-leave-in-the-middle", True, 2, [(J, 0, 1, 5), (J, 0, 2, 5), (J, 0, 3, 5), (R, 0, 4), (C, 1, 6), (C, 1, 4), (C, 2, 0), (C, 2, 7), (R, 0, 5), A]),
    case("h-exactly-enough", True, 1, [(J, 0, 1, 8), (J, 0, 2, 1), (R, 0, 3), (C, 1, 3), (C, 1, 3), (R, 0, 1)]),
    case("h-back-again", True, 2, [(J, 0, 1, 5), (J, 0, 2, 5), (R, 0, 2), (C, 1, 1), (J, 1, 1, 5), (C, 1, 2), (R, 1, 1), (R, 1, 1), (J, 0, 1, 1), (R, 0, 5), A]),
    case("h-huge", True, 1, [(J, 0, B, B), (J, 0, 0, B), (R, 0, B - 1), (C, B, B - 1), (R, 0, B), (J, 0, 0, B), (R, 0, 1), (C, 0, 1), (R, 0, B)]),
]
for i, a in enumerate([(60, 1, 5, 6, (3, 3, 2, 1)), (150, 2, 10, 8, (3, 4, 2, 2)), (300, 3, 12, 12, (3, 5, 1, 4)), (400, 10, 60, 5, (4, 3, 1, 4)), (400, 2, 100, 40, (5, 6, 1, 1))]):
    tests.append(case(f"h-rand-{i}", True, *rand(rng, *a)))
long = [(J, 0, c, 10**6 + c) for c in range(600)]
for i in range(600): long += [(C, i * 7 % 600, 2 * 10**6 + i)] + ([(R, 0, 10**7)] if i % 50 == 49 else [])
tests.append(case("h-long-line", True, 1, long + [(R, 0, B), (R, 0, B)]))
tests.append(case("h-large", True, *rand(rng, 1000, 10, 500, B, (6, 4, 2, 1))))
(here / "tests.json").write_text(json.dumps(tests, separators=(",", ":")) + "\n")
print(len(tests), "tests")
