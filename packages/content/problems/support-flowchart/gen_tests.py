"""Regenerates tests.json deterministically from the Python reference solution, cross-checked
against a version that finds cycles by reachability and replays the whole history for each request."""
import json, random, importlib.util, pathlib

here = pathlib.Path(__file__).parent
spec = importlib.util.spec_from_file_location("solution", here / "solution.py")
mod = importlib.util.module_from_spec(spec); spec.loader.exec_module(mod)

YN = {"yes", "no"}
CAN = {"status": {"cooking", "driving", "delivered"}, "late": YN, "total": YN, "refund": set(), "escalate": set(), "close": set()}


def verdict(nodes, edges):
    kind = {n[0]: n[1] for n in nodes}
    if set(kind.values()) - set(CAN): return "unknown kind"
    for f, o, t in edges:
        if f not in kind or t not in kind or o not in CAN[kind[f]]: return "bad edge"
    pairs = [(f, o) for f, o, _ in edges]
    if len(set(pairs)) < len(pairs): return "bad edge"
    if any((n, o) not in pairs for n in kind for o in CAN[kind[n]]): return "missing branch"
    for n in kind:
        seen, todo = set(), [n]
        while todo:
            at = todo.pop()
            for f, _, t in edges:
                if f == at and t not in seen: seen.add(t); todo.append(t)
        if n in seen: return "cycle"
    return "ok"


def walk(chart, status, late, total):
    nodes, edges = chart
    at, trace = nodes[0], []
    for _ in nodes:
        trace.append(at[0])
        if at[1] in ("escalate", "close"): return trace + [at[1]]
        if at[1] == "refund": return trace + ["refund %d" % ((total * int(at[2]) - total * int(at[2]) % 100) / 100)]
        out = {"status": status, "late": ["no", "yes"][late >= int(at[2] or 0)], "total": ["no", "yes"][total >= int(at[2] or 0)]}[at[1]]
        to = next(t for f, o, t in edges if (f, o) == (at[0], out))
        at = next(n for n in nodes if n[0] == to)
    raise AssertionError("walk does not end")


def brute(calls):
    out = []
    for i, (method, args) in enumerate(calls):
        if method == "load":
            out.append(verdict(*args)); continue
        old = [out[j] for j in range(i) if calls[j][0] == "handle" and calls[j][1][0] == args[0] and out[j][-1].startswith("refund")]
        chart = [calls[j][1] for j in range(i) if out[j] == "ok"][-1]
        out.append(old[0] if old else walk(chart, *args[1:]))
    return out


def case(id, hidden, calls, explanation=None, check=True):
    o = mod.SupportDesk()
    got = [getattr(o, m)(*json.loads(json.dumps(a))) for m, a in calls]
    if check: assert got == brute(calls), id
    t = {"id": id, "hidden": hidden, "ctorArgs": [], "calls": [{"method": m, "args": a} for m, a in calls], "expected": got}
    if explanation: t["explanation"] = explanation
    return t


def L(nodes, edges): return ("load", [[n.split(",") for n in nodes.split()], [e.split(",") for e in edges.split()]])
def H(*a): return ("handle", list(a))


def chart(rng, n, near):
    """A sound chart whose edges go at most `near` places down the list of names."""
    names = [f"n{i}" for i in rng.sample(range(10 * n), n)]
    nodes, edges = [], []
    for i, name in enumerate(names):
        kind = rng.choice(["status", "late", "late", "total"] if i < n * 2 // 3 else ["refund", "refund", "escalate", "close"])
        value = {"late": rng.randint(0, 60), "total": rng.randint(0, 5000), "refund": rng.randint(1, 100)}.get(kind, "")
        nodes.append([name, kind, str(value)])
        edges += [[name, o, names[min(n - 1, i + rng.randint(1, near))]] for o in sorted(CAN[kind])]
    rng.shuffle(edges)
    return nodes, edges


def spoil(rng, nodes, edges):
    nodes, edges = [list(n) for n in nodes], [list(e) for e in edges]
    for _ in range(rng.choice([1, 1, 1, 2])):
        e, r = rng.choice(edges), rng.randrange(8)
        if r == 0: rng.choice(nodes)[1] = rng.choice(["Late", "email", "refunds"])
        elif r == 1: e[rng.choice([0, 2])] = "nobody"
        elif r == 2: e[1] = rng.choice(["maybe", "yes", "cooking"])
        elif r == 3: edges.append([e[0], e[1], rng.choice(nodes)[0]])
        elif r == 4 and len(edges) > 1: edges.remove(e)
        elif r == 5: edges.append([nodes[-1][0], "yes", nodes[0][0]])
        else: e[2] = rng.choice(nodes[:max(1, len(nodes) // 2)])[0]
    return nodes, edges


def ask(rng, orders): return H(rng.randrange(orders), rng.choice(sorted(CAN["status"])), rng.randint(0, 70), rng.randint(100, 6000))


def rand(rng, rounds, n, near, asks, orders):
    calls = [("load", list(chart(rng, n, near)))]
    for _ in range(rounds):
        calls += [ask(rng, orders) for _ in range(asks)]
        c = chart(rng, n, near)
        calls.append(("load", list(c if rng.random() < 0.3 else spoil(rng, *c))))
    return calls + [ask(rng, orders) for _ in range(asks)]


def ladder(n, back=None):
    """Both outcomes of every step lead to the next one."""
    nodes = [[f"s{i}", "late", str(i % 50)] for i in range(n)] + [["end", "refund", "10"]]
    edges = [[f"s{i}", o, f"s{i + 1}" if i + 1 < n else "end"] for i in range(n) for o in ("yes", "no")]
    if back is not None: edges[-1][2] = f"s{back}"
    return ("load", [nodes, edges])


rng = random.Random(191)
base = L("start,status, slow,late,30 wait,close, half,refund,50 person,escalate,",
         "start,cooking,slow start,driving,slow start,delivered,person slow,yes,half slow,no,wait")
tests = [
    case("s1", False, [base, H(7, "driving", 10, 2501), H(7, "driving", 30, 2501), H(7, "delivered", 45, 2501)],
         "At 10 minutes the order is only closed, so it is walked again at 30. Half of 2501 is 1250, rounded down. The last request repeats the refund's answer; its new status is not looked at."),
    case("s2", False, [
        L("a,late,5 b,close,", "a,yes,b"), L("a,late,5 b,close,", "a,yes,b a,no,a"), L("a,late,5 b,close,", "a,yes,b a,no,b b,yes,a"),
        L("a,late,5 b,hang-up,", "a,yes,c"), L("a,late,5 b,close,", "a,yes,b a,no,b")],
         "No edge for \"no\"; an edge from a to itself; an edge that leaves an action; an unknown kind, which comes before the edge to a missing node; and a sound chart in which both outcomes lead to the same node."),
    case("s3", False, [L("a,total,1000 b,refund,100 c,refund,20", "a,yes,c a,no,b"), H(1, "cooking", 0, 999), H(2, "cooking", 0, 1000),
                       L("x,status, y,late,0", "x,cooking,y x,driving,y"), H(3, "delivered", 0, 5000), L("z,close,", ""), H(1, "driving", 9, 400), H(4, "driving", 9, 400)],
         "The second chart is rejected, so order 3 still uses the first. After the third chart is loaded, order 1 gets its old refund again and order 4 is closed."),
    case("h-one-action", True, [L("only,refund,1", ""), H(0, "cooking", 0, 199), H(0, "cooking", 0, 10**6), H(10**9, "cooking", 0, 10**6)]),
    case("h-far-cycle", True, [L("a,close,", ""), L("a,close, b,late,1 c,late,2 d,close,", "b,yes,c b,no,d c,yes,d c,no,b"), L("a,close, b,late,1 c,late,2 d,close,", "b,yes,c b,no,d c,yes,d c,no,d"), H(5, "driving", 1, 100)]),
    case("h-order-of-problems", True, [
        L("a,late,1 b,close,", "a,no,a"), L("a,late,1 b,close,", "a,no,a a,no,b"), L("a,late,1 b,close,", "a,no,a a,yes,zz"), L("a,late,1 b,Close,", "a,no,a a,yes,zz"),
        L("a,status, b,close,", "a,yes,b a,no,b"), L("a,status, b,close,", "a,cooking,b a,driving,b"), L("a,late,1 b,close,", "zz,no,b a,yes,b a,no,b"), L("a,late,1 b,close,", "a,yes,b a,no,b a,yes,b")]),
    case("h-edges-of-checks", True, [L("t,total,100 u,late,0 v,late,10000 w,refund,99 x,close, y,escalate,", "t,yes,u t,no,x u,yes,v u,no,x v,yes,w v,no,y"),
                                     H(1, "driving", 9999, 100), H(1, "driving", 10000, 101), H(1, "driving", 0, 101)]),
    case("h-closed-then-refunded", True, [base] + [H(i % 4, "cooking", 5 * i, 1000 + i) for i in range(16)] + [L("p,escalate,", "")] + [H(i, "delivered", 1, 300) for i in range(6)]),
]
for i, a in enumerate([(12, 4, 2, 2, 5), (20, 6, 3, 3, 12), (20, 12, 4, 6, 40), (8, 30, 6, 15, 60), (4, 60, 10, 25, 200)]):
    tests.append(case(f"h-rand-{i}", True, rand(rng, *a)))
tests += [
    case("h-ladder", True, [ladder(60), H(1, "driving", 20, 999), ladder(60, 59), ladder(60, 0), H(2, "driving", 3, 555)]),
    case("h-large", True, [ladder(900), H(1, "driving", 20, 10**6), H(1, "cooking", 0, 100), ladder(700, 400), H(2, "driving", 3, 555)], check=False),
]
(here / "tests.json").write_text(json.dumps(tests, separators=(",", ":")) + "\n")
seen = [e for t in tests for e in t["expected"] if isinstance(e, str)]
print(len(tests), "tests", {k: seen.count(k) for k in sorted(set(seen))})
