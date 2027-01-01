"""Regenerates tests.json deterministically from the Python reference solution, cross-checked
against a plain list that holds every fact once and is searched in both directions."""
import json, random, importlib.util, pathlib

here = pathlib.Path(__file__).parent
spec = importlib.util.spec_from_file_location("solution", here / "solution.py")
mod = importlib.util.module_from_spec(spec); spec.loader.exec_module(mod)


def brute(reverses, calls):
    entries, facts, out = {}, [], []  # a fact is [source, relation, target, props]
    by_key = lambda props: sorted(props, key=lambda p: p.split("=")[0])
    same = lambda r, q: [r, q] in reverses or [q, r] in reverses
    def find(s, r, t):
        return [f for f in facts if f[:3] == [s, r, t] or f[0] == t and f[2] == s and same(f[1], r)]
    for method, *a in calls:
        if method == "put":
            out.append(a[0] not in entries); entries[a[0]] = a[1]
        elif method == "describe": out.append(by_key(entries.get(a[0], [])))
        elif method == "linked": out.append(bool(find(*a)))
        elif method == "outgoing":
            hits = {t: f[3] for t in entries for f in find(a[0], a[1], t)}
            out.append([" ".join([t] + by_key(hits[t])) for t in sorted(hits)])
        else:
            if method == "connect" and not (a[0] in entries and a[2] in entries): out.append(False); continue
            old = find(*a[:3])
            facts = [f for f in facts if f not in old]
            if method == "connect": facts.append(a)
            out.append(method == "connect" or bool(old))
    return out


def case(id, hidden, reverses, calls, explanation=None):
    o = mod.VillageArchive([list(r) for r in reverses])
    got = [getattr(o, m)(*[list(x) if isinstance(x, list) else x for x in a]) for m, *a in calls]
    if len(calls) <= 700: assert got == brute(reverses, calls), id
    t = {"id": id, "hidden": hidden, "ctorArgs": [reverses], "calls": [{"method": m, "args": a} for m, *a in calls], "expected": got}
    if explanation: t["explanation"] = explanation
    return t


def name(i):
    return "abcdefghij"[i // 100 % 10] + "aeiou"[i // 10 % 10 % 5] + "klmnpqrstv"[i % 10] + ("x" if i // 10 % 10 > 4 else "")


def rand(rng, n, people, relations, most):
    """Most ties are between few entries, so that they are made again and removed from either side."""
    names, calls = [name(i) for i in range(people)], []
    props = lambda: [f"{k}={rng.randint(0, 99)}" for k in rng.sample(["age", "ag", "since", "job", "zeal"], rng.randint(0, most))]
    for _ in range(n):
        kind = rng.choices(["put", "describe", "connect", "disconnect", "linked", "outgoing"], [2, 1, 6, 3, 4, 3])[0]
        s, r, t = rng.choice(names), rng.choice(relations), rng.choice(names)
        calls.append({"put": (kind, s, props()), "describe": (kind, s), "connect": (kind, s, r, t, props()), "outgoing": (kind, s, r)}.get(kind, (kind, s, r, t)))
    return calls


rng = random.Random(30)
PAIRS = [["teaches", "taught_by"], ["neighbour_of", "neighbour_of"]]
T, B, N = "teaches", "taught_by", "neighbour_of"
new = lambda *names: [("put", n, []) for n in names]
tests = [
    case("s1", False, PAIRS, [("put", "anna", ["job=baker", "age=61"]), ("put", "ben", []), ("describe", "anna"), ("connect", "anna", T, "ben", ["since=3"]),
                              ("outgoing", "ben", B), ("connect", "ben", B, "anna", ["what=bread"]), ("outgoing", "anna", T), ("linked", "ben", T, "anna"),
                              ("disconnect", "anna", T, "ben"), ("linked", "ben", B, "anna"), ("connect", "anna", N, "carl", [])],
         "anna teaches ben and ben taught_by anna are one tie. The second connect replaces its properties, so since=3 is gone, and the disconnect removes it for both."),
    case("s2", False, PAIRS, new("mill", "inn") + [("connect", "mill", N, "inn", ["wall=shared"]), ("outgoing", "inn", N), ("connect", "inn", N, "inn", []),
                              ("outgoing", "inn", N), ("disconnect", "inn", N, "mill"), ("outgoing", "mill", N), ("outgoing", "inn", N)],
         "neighbour_of is its own reverse, so the tie is seen from both houses. The tie of the inn to itself is one tie and is listed once."),
    case("s3", False, PAIRS, new("dora", "emil") + [("connect", "dora", "admires", "emil", ["much=very"]), ("linked", "emil", "admires", "dora"), ("outgoing", "emil", "admires"),
                              ("put", "dora", ["age=9"]), ("outgoing", "dora", "admires"), ("disconnect", "emil", "admires", "dora")],
         "admires is not listed and has no reverse, so emil has no tie to dora. The second put replaces dora's properties and keeps the tie."),
    case("h-unknown", True, PAIRS, [("describe", "a"), ("linked", "a", T, "b"), ("outgoing", "a", T), ("disconnect", "a", T, "b"), ("connect", "a", T, "a", []), ("put", "a", []),
                                   ("connect", "a", T, "b", []), ("connect", "b", T, "a", []), ("put", "b", []), ("linked", "a", T, "b"), ("outgoing", "a", B)]),
    case("h-no-reverses", True, [], new("a", "b") + [("connect", "a", T, "b", ["x=1"]), ("connect", "b", B, "a", ["x=2"]), ("outgoing", "a", T), ("outgoing", "b", B), ("disconnect", "b", B, "a"), ("outgoing", "a", T)]),
    case("h-tie-to-itself", True, PAIRS, new("a") + [("connect", "a", T, "a", ["x=1"]), ("outgoing", "a", B), ("connect", "a", B, "a", ["x=2"]), ("outgoing", "a", T), ("disconnect", "a", B, "a"), ("linked", "a", T, "a"),
                                                  ("connect", "a", N, "a", ["y=1"]), ("connect", "a", N, "a", []), ("outgoing", "a", N), ("disconnect", "a", N, "a"), ("disconnect", "a", N, "a")]),
    case("h-both-directions", True, PAIRS, new("a", "b") + [("connect", "a", T, "b", ["x=1"]), ("connect", "b", T, "a", ["x=2"]), ("outgoing", "a", T), ("outgoing", "a", B), ("disconnect", "a", B, "b"), ("outgoing", "a", T), ("outgoing", "b", T), ("outgoing", "b", B)]),
    case("h-key-order", True, PAIRS, [("put", "a", ["b=1", "ab=0", "a=9", "aa=5", "abc=zz"]), ("describe", "a"), ("put", "a", ["c=1"]), ("describe", "a"), ("put", "b", []), ("connect", "a", N, "b", ["zz=1", "z=2", "a=3"]), ("outgoing", "b", N)]),
    case("h-target-order", True, PAIRS, new("z", "an", "anna", "ann", "b", "a") + [("connect", "z", T, t, p) for t, p in [("b", []), ("anna", ["a=1"]), ("a", ["z=1"]), ("ann", []), ("an", ["q=5"])]] + [("outgoing", "z", T)]),
    case("h-pair-listed-other-way", True, [["below", "above"]], new("a", "b") + [("connect", "a", "above", "b", ["m=1"]), ("outgoing", "b", "below"), ("disconnect", "b", "below", "a"), ("outgoing", "a", "above")]),
]
for i, a in enumerate([(60, 2, [T, B, N], 2), (200, 3, [T, B, N, "admires"], 2), (400, 5, [T, B, N], 5), (700, 12, [T, B, N, "admires", "likes"], 2)]):
    tests.append(case(f"h-rand-{i}", True, PAIRS, rand(rng, *a)))
hub, names = "hub", [name(i) for i in range(500)]
assert len(set(names)) == 500
calls = new(hub, *names) + [("connect", hub, T, n, []) if i % 2 else ("connect", n, B, hub, []) for i, n in enumerate(names)]
calls += [("linked", hub, T, rng.choice(names)) if rng.random() < 0.5 else ("linked", rng.choice(names), B, hub) for _ in range(450)]
calls += [("disconnect", hub, T, n) for n in names[100:]] + [("outgoing", hub, T), ("outgoing", names[7], B), ("outgoing", names[107], B)]
tests.append(case("h-large", True, PAIRS, calls))
(here / "tests.json").write_text(json.dumps(tests, separators=(",", ":")) + "\n")
print(len(tests), "tests")
