"""Regenerates tests.json deterministically from the Python reference solution, cross-checked
against a search through the whole log for the moments at which the breaker opened and closed."""
import json, random, importlib.util, pathlib

here = pathlib.Path(__file__).parent
spec = importlib.util.spec_from_file_location("solution", here / "solution.py")
mod = importlib.util.module_from_spec(spec); spec.loader.exec_module(mod)
S, F, Q = "start", "finish", "state"


def phases(limit, window, cooldown, ops, got):
    """(log position, closed?, time, position of the trial's start) for every opening and closing."""
    begun = {got[i]: i for i, op in enumerate(ops) if op[0] == S and got[i]}
    at, closed, since, out = -1, True, 0, []
    for _ in range(len(ops) + 1):
        later = range(at + 1, len(ops))
        trial = None
        if closed:
            bad = [i for i in later if ops[i][0] == F and not ops[i][3] and begun[ops[i][1]] > at]
            end = next((i for i in bad if sum(j <= i and ops[j][2] > ops[i][2] - window for j in bad) >= limit), None)
        else:
            trial = next((i for i in later if ops[i][0] == S and ops[i][1] >= since + cooldown), None)
            end = None if trial is None else next((i for i in later if ops[i][0] == F and ops[i][1] == got[trial]), None)
        out.append((at, closed, since, trial))
        if end is None: break
        at, closed, since = end, not closed and ops[end][3], ops[end][2]
    return out


def brute(limit, window, cooldown, ops, got):
    spans, out, n = phases(limit, window, cooldown, ops, got), [], 0
    for i, op in enumerate(ops):
        at, closed, since, trial = [p for p in spans if p[0] < i][-1]
        if op[0] == F: out.append(None)
        elif op[0] == Q: out.append("closed" if closed else "open" if op[1] < since + cooldown else "half-open")
        elif closed or trial == i: n += 1; out.append(n)
        else: out.append(0)
    return out


def case(id, hidden, conf, ops, explanation=None):
    b = mod.Breaker(*conf)
    got = [getattr(b, op[0])(*op[1:]) for op in ops]
    if len(ops) <= 600: assert got == brute(*conf, ops, got), id
    times = [op[2] if op[0] == F else op[1] for op in ops]
    assert times == sorted(times), id
    t = {"id": id, "hidden": hidden, "ctorArgs": list(conf), "calls": [{"method": op[0], "args": list(op[1:])} for op in ops], "expected": got}
    if explanation: t["explanation"] = explanation
    return t


def rand(rng, n, conf, gap, bad, asks):
    """Random calls that overlap; `bad` is the chance that one fails."""
    b, ops, t, live = mod.Breaker(*conf), [], 0, []
    for _ in range(n):
        t += rng.randint(0, gap)
        r = rng.random()
        if r < asks: ops.append((Q, t))
        elif live and r < asks + (1 - asks) * 0.5:
            op = (F, live.pop(rng.randrange(len(live)) if rng.random() < 0.5 else -1), t, rng.random() >= bad)
            b.finish(*op[1:]); ops.append(op)
        else:
            ops.append((S, t)); got = b.start(t)
            if got: live.append(got)
    return conf, ops


rng = random.Random(21)
tests = [
    case("s1", False, (2, 10, 5), [(S, 0), (S, 1), (S, 1), (F, 1, 2, False), (F, 2, 4, False), (S, 8), (Q, 9), (S, 9), (S, 10), (F, 3, 11, True), (Q, 11), (F, 4, 12, True), (Q, 12)],
         "Opens at 4 and is half-open from 9. Call 3 was let through before the breaker opened, so its result at 11 says nothing; the trial, call 4, closes it at 12."),
    case("s2", False, (2, 10, 5), [(S, 0), (F, 1, 0, False), (S, 3), (F, 2, 3, True), (S, 10), (F, 3, 10, False), (Q, 10), (S, 19), (F, 4, 19, False), (Q, 19)],
         "At time 10 the failure from time 0 is exactly ten seconds old and no longer counts. At time 19 the one from time 10 still does, so the breaker opens."),
    case("s3", False, (1, 5, 3), [(S, 1), (F, 1, 1, False), (S, 3), (S, 4), (F, 2, 6, False), (Q, 8), (Q, 9), (S, 20), (S, 20), (F, 3, 21, True), (S, 21)],
         "The first trial fails at 6, so the breaker is open until 9. The second trial starts at 20 and closes it at 21; refused calls use up no ids."),
    case("h-late-failures-while-open", True, (1, 100, 10), [(S, 0), (S, 0), (S, 0), (F, 1, 1, False), (F, 2, 8, False), (Q, 10), (Q, 11), (S, 11), (F, 3, 12, False), (Q, 12), (F, 4, 13, True), (Q, 13)]),
    case("h-late-failure-after-closing", True, (1, 100, 5), [(S, 0), (S, 0), (F, 1, 1, False), (S, 6), (F, 3, 7, True), (F, 2, 8, False), (Q, 8), (S, 9), (F, 4, 9, False), (Q, 9)]),
    case("h-closing-forgets", True, (3, 1000, 5), [(S, 0), (S, 0), (S, 0), (F, 1, 1, False), (F, 2, 1, False), (F, 3, 1, False), (S, 6), (F, 4, 6, True), (S, 7), (S, 7), (S, 7), (F, 5, 8, False), (F, 6, 8, False), (Q, 8), (F, 7, 9, False), (Q, 9)]),
    case("h-success-does-not-clear", True, (3, 50, 5), [op for i in range(1, 7) for op in ((S, i), (F, i, i, i % 2 == 0))][:10] + [(Q, 5), (S, 9), (S, 10)]),
    case("h-late-trial-of-the-past", True, (2, 9, 4), [(S, 0), (S, 0), (S, 0), (S, 0), (F, 1, 0, False), (F, 2, 0, False), (S, 4), (F, 3, 4, False), (F, 4, 4, True), (Q, 4), (S, 4), (F, 5, 4, False), (S, 7), (Q, 8), (S, 8), (F, 6, 8, True), (S, 8)]),
    case("h-far", True, (1, 10**9, 10**9), [(Q, 0), (S, 1), (F, 1, 10**9, False), (S, 10**9), (Q, 10**9)]),
]
for i, a in enumerate([(40, (1, 3, 4), 2, 0.7, 0.3), (200, (2, 8, 5), 2, 0.5, 0.2), (400, (3, 20, 6), 2, 0.4, 0.2), (600, (4, 30, 10), 3, 0.5, 0.1), (600, (6, 15, 3), 1, 0.7, 0.1)]):
    tests.append(case(f"h-rand-{i}", True, *rand(rng, *a)))
tests.append(case("h-large", True, *rand(rng, 2500, (42, 90, 10), 1, 0.5, 0.05)))
for _ in range(1500):  # small random cases, only checked
    case("check", True, *rand(rng, rng.randint(1, 40), tuple(rng.randint(1, 6) for _ in range(3)), rng.randint(0, 3), rng.random(), 0.2))
(here / "tests.json").write_text(json.dumps(tests, separators=(",", ":")) + "\n")
print(len(tests), "tests")
