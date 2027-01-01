"""Regenerates tests.json deterministically from the Python reference solution, cross-checked
against one plain list of books."""
import json, random, importlib.util, pathlib, re

here = pathlib.Path(__file__).parent
spec = importlib.util.spec_from_file_location("solution", here / "solution.py")
mod = importlib.util.module_from_spec(spec); spec.loader.exec_module(mod)


def brute(names, widths, calls):
    shelf, out = list(zip(names, widths)), []
    for method, args in calls:
        on = [n for n, _ in shelf]
        if method == "leftEdge":
            out.append(sum(w for _, w in shelf[:on.index(args[0])]) if args[0] in on else -1)
        else:
            out.append(args[0] not in on)
            if out[-1]: shelf.insert(args[2], (args[0], args[1]))
    return out


def case(id, hidden, names, widths, calls, explanation=None, check=True):
    assert len(names) == len(widths) == len(set(names)) <= 3 * 10**4 and len(calls) <= 3 * 10**4
    on, books = set(names), list(zip(names, widths)) + [a[:2] for m, a in calls if m == "insert"]
    assert all(re.fullmatch("[a-z0-9]{1,10}", n) and 1 <= w <= 10**6 for n, w in books)
    assert all(re.fullmatch("[a-z0-9]{1,10}", a[0]) for _, a in calls)
    for m, a in calls:
        if m == "insert": assert 0 <= a[2] <= len(on); on.add(a[0])
    shelf = mod.Shelf(list(names), list(widths))
    got = [getattr(shelf, m)(*a) for m, a in calls]
    if check: assert got == brute(names, widths, calls), id
    t = {"id": id, "hidden": hidden, "ctorArgs": [names, widths], "calls": [{"method": m, "args": a} for m, a in calls], "expected": got}
    if explanation: t["explanation"] = explanation
    return t


def edge(name): return ("leftEdge", [name])
def put(name, width, index): return ("insert", [name, width, index])


def rand(rng, n, q, widest, inserts, where):
    """`where(count)` picks the index of an insert; one insert in ten repeats a name."""
    names, widths = [f"b{i}" for i in range(n)], [rng.randint(1, widest) for _ in range(n)]
    on, calls = list(names), []
    for i in range(q):
        if not on or rng.random() < inserts:
            if on and rng.random() < .1:
                calls.append(put(rng.choice(on), rng.randint(1, widest), where(len(on))))
            else:
                calls.append(put(f"n{i}", rng.randint(1, widest), where(len(on)))); on.append(f"n{i}")
        else:
            calls.append(edge(rng.choice(on) if rng.random() < .95 else "none"))
    return names, widths, calls


rng = random.Random(5)
anywhere = lambda count: rng.randint(0, count)
tests = [
    case("s1", False, ["atlas", "novel", "poems"], [40, 25, 10],
         [edge("poems"), put("diary", 15, 1), edge("novel"), edge("atlas"), put("novel", 99, 0), edge("poems"), edge("songs")],
         "diary goes between atlas and novel and pushes novel and poems 15 to the right. The second novel is refused, so its width counts nowhere."),
    case("s2", False, [], [], [edge("a"), put("a", 7, 0), put("b", 5, 1), put("c", 3, 0), edge("a"), edge("b"), edge("c")],
         "The shelf ends up as c, a, b with widths 3, 7, 5."),
    case("s3", False, ["x", "y"], [1, 1000000], [put("z", 2, 2), edge("z"), put("w", 9, 2), edge("z"), edge("y")],
         "z goes behind the last book, at 1 + 1000000. Then w takes its place and pushes it on by 9."),
    case("h-one", True, ["only"], [5], [edge("only"), put("only", 5, 1), put("only", 5, 0), edge("only"), edge("onl")]),
    case("h-front", True, [], [], [c for i in range(25) for c in (put(f"f{i}", i + 1, 0), edge("f0"))]),
    case("h-back", True, ["a"], [3], [c for i in range(25) for c in (put(f"f{i}", i + 1, i + 1), edge(f"f{i}"), edge("a"))]),
    case("h-same-gap", True, ["l", "r"], [10, 20], [put(f"g{i}", 2, 1) for i in range(60)] + [edge("r"), edge("l"), edge("g0"), edge("g59")]),
]
for i, (n, q, widest, inserts) in enumerate([(3, 20, 5, .5), (0, 60, 9, .5), (10, 200, 1000, .4), (300, 150, 10**6, .2), (0, 250, 10**6, .7)]):
    tests.append(case(f"h-rand-{i}", True, *rand(rng, n, q, widest, inserts, anywhere)))
# One spot gets every insert, more than a block of the reference holds.
tests.append(case("h-crowded-spot", True, *rand(rng, 20, 960, 50, .95, lambda count: 10)))
# A long shelf, asked for books far to the right: a walk takes about the whole time limit in Python, little in C++.
n, calls = 7000, []
for i in range(1500):
    calls.append(put(f"n{i}", rng.randint(1, 99), rng.randint(0, 50)) if i % 7 == 0 else edge(f"b{rng.randint(n - 600, n - 1)}"))
names, widths = [f"b{i}" for i in range(n)], [rng.randint(1, 99) for _ in range(n)]
t = case("h-long-shelf", True, names, widths, calls, check=False)
put_before = 0
for (m, a), got in zip(calls, t["expected"]):  # every insert lands left of every book asked for
    if m == "insert": put_before += a[1]
    else: assert got == put_before + sum(widths[:int(a[0][1:])])
tests.append(t)
(here / "tests.json").write_text(json.dumps(tests, separators=(",", ":")) + "\n")
print(len(tests), "tests")
