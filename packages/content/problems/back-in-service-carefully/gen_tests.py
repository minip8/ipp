"""Writes tests.json for back-in-service-carefully. The expected values come from Model, which replays the whole history of
calls for every question and knows no threads; solution.py with harness.py must agree. Run: python3 gen_tests.py"""
import json
import pathlib
import random

here = pathlib.Path(__file__).parent
rng = random.Random(357)
space = {}
exec((here / "solution.py").read_text() + "\n" + (here / "harness.py").read_text(), space)


class Model:
    def __init__(self, fail_limit, cool_down, trials):
        self.f, self.c, self.k = fail_limit, cool_down, trials
        self.now = 0
        self.periods = [("closed", 0)]  # every state so far, with its first moment
        self.ended = [[]]  # for each period, the results of its own calls in the order in which they ended
        self.let_in = [0]
        self.running = {}  # id -> period

    def enter(self, state):
        self.periods.append((state, self.now))
        self.ended.append([])
        self.let_in.append(0)

    def setTime(self, t):
        self.now = t
        if self.periods[-1][0] == "open" and t - self.periods[-1][1] >= self.c:
            self.enter("trial")

    def state(self):
        return self.periods[-1][0]

    def start(self, cid):
        if self.state() == "open" or self.state() == "trial" and self.let_in[-1] == self.k:
            return False
        self.let_in[-1] += 1
        self.running[cid] = len(self.periods) - 1
        return True

    def finish(self, cid, outcome):
        period = self.running.pop(cid)
        self.ended[period].append(outcome == "S")
        if period == len(self.periods) - 1:
            results = self.ended[period]
            if self.state() == "closed":
                if len(results) >= self.f and not any(results[-self.f:]):
                    self.enter("open")
            elif not all(results):
                self.enter("open")
            elif len(results) == self.k:
                self.enter("closed")
        return {"S": "done", "F": "failed", "X": "raised"}[outcome]

    def run(self, outcomes):
        return [self.finish("r", o) if self.start("r") else "refused" for o in outcomes]

    def begin(self, cid):
        return "running" if self.start(cid) else "refused"

    def end(self, cid, outcome):
        return self.finish(cid, outcome)

    def rush(self, n):
        assert n + len(self.running) <= 12
        ids = [i for i in range(n) if self.start(("rush", i))]
        for i in ids:
            self.finish(("rush", i), "S")
        return [len(ids), len(ids)]

    def askWhileStarting(self):
        assert self.state() == "trial" and self.let_in[-1] == 0 and self.periods[-1][1] == self.now
        assert self.k + 3 + len(self.running) <= 12
        out = [self.state()] + [self.begin(("ask", i)) for i in range(self.k + 1)]
        for i in range(self.k):
            self.finish(("ask", i), "S")
        return out


def case(cid, args, calls, explanation=None):
    f, c, k = args
    assert 1 <= f <= 100 and 1 <= k <= 10 and 1 <= c <= 10**6
    model, real, expected, time = Model(*args), space["BreakerCheck"](*args), [], 0
    for name, *a in calls:
        if name == "setTime":
            assert time <= a[0] <= 10**9
            time = a[0]
        want, got = getattr(model, name)(*a), getattr(real, name)(*a)
        assert want == got, (cid, name, a, want, got)
        assert len(model.running) <= 12
        expected.append(want)
    assert not model.running, cid
    t = {"id": cid, "hidden": explanation is None, "ctorArgs": list(args),
         "calls": [{"method": n, "args": a} for n, *a in calls], "expected": expected}
    if explanation:
        t["explanation"] = explanation
    return t


def rand_case(cid, args, n, overlap):
    """Calls that overlap in random ways. The model is asked first, so that only running calls are ended."""
    model, calls, now, nxt = Model(*args), [], 0, 1
    for _ in range(n):
        r = rng.random()
        if r < 0.2:
            now += rng.randint(0, args[1])
            calls.append(("setTime", now))
        elif r < 0.3:
            calls.append(("state",))
        elif r < 0.3 + overlap and len(model.running) < 10:
            calls.append(("begin", nxt))
            nxt += 1
        elif r < 0.3 + 2 * overlap and model.running:
            calls.append(("end", rng.choice(sorted(model.running)), rng.choice("SSSFX")))
        else:
            calls.append(("run", "".join(rng.choice("SFFX") for _ in range(rng.randint(1, 3)))))
        name, *a = calls[-1]
        getattr(model, name)(*a)
    calls += [("end", i, "S") for i in sorted(model.running)] + [("state",)]
    return case(cid, args, calls)


for _ in range(300):
    rand_case("x", (rng.randint(1, 3), rng.randint(1, 5), rng.randint(1, 3)), 30, 0.25)


def T(t):
    return ("setTime", t)


S = ("state",)
ASK = ("askWhileStarting",)
tests = [
    case("s1-opens", (3, 10, 1), [("run", "FFFS"), S, T(9), S, ("run", "S"), T(10), S, ("run", "S"), S],
         "The third failure in a row opens the breaker at time 0, and the fourth call is refused. At time 10 the trial begins; its only call succeeds, and the breaker closes."),
    case("s2-in-a-row", (2, 10, 1), [("run", "FSFSF"), S, ("run", "F"), S],
         "No two calls in a row fail until the last one. Then the breaker opens."),
    case("s3-two-at-once", (1, 5, 2),
         [("begin", 1), ("begin", 2), S, ("end", 2, "F"), S, T(5), ("begin", 3), ("begin", 4), ("begin", 5),
          ("end", 1, "F"), ("end", 3, "S"), S, ("end", 4, "S"), S],
         "Calls 1 and 2 run at the same time. Call 2 fails and opens the breaker. At time 5 two trial calls may run, and the third is refused. Call 1 belongs to an earlier state, so its failure changes nothing. When both trial calls have succeeded, the breaker closes."),
    case("limit-one", (1, 1, 1), [("run", "SF"), S, T(1), S, ("run", "F"), S, T(2), ("run", "SS"), S]),
    case("exceptions", (2, 10, 2), [("run", "XX"), S, T(10), ("run", "X"), S, T(19), S, T(20), ("run", "SX"), S, T(30),
                                    ("run", "SS"), S, ("run", "XF"), S]),
    case("exception-among-others", (3, 10, 1), [("run", "FXF"), S, T(10), ("run", "S"), ("run", "XSXXX"), S]),
    case("cool-down-starts-again", (1, 100, 3),
         [T(50), ("run", "F"), T(149), S, T(150), S, ("run", "S"), T(170), ("run", "F"), T(250), S, T(269), S, T(270), S,
          ("run", "SSSF"), S]),
    case("trial-calls-wait", (1, 10, 3),
         [("run", "F"), T(10), ("begin", 1), ("begin", 2), ("end", 1, "S"), ("begin", 3), ("begin", 4), S,
          ("end", 2, "S"), ("run", "S"), S, ("end", 3, "S"), S, ("run", "S")]),
    case("late-results", (2, 10, 1),
         [("begin", 1), ("begin", 2), ("begin", 3), ("run", "FF"), ("end", 1, "S"), S, T(10), ("begin", 4),
          ("end", 2, "S"), S, ("end", 4, "S"), S, ("run", "F"), ("end", 3, "F"), S, ("run", "F"), S]),
    case("second-trial-fails-late", (1, 10, 2),
         [("run", "F"), T(10), ("begin", 1), ("begin", 2), ("end", 1, "F"), T(15), ("end", 2, "F"), S, T(20), S,
          ("run", "SS"), S]),
    case("rush-when-closed", (3, 10, 1), [("rush", 12), S, ("run", "FF"), ("rush", 2), ("run", "FF"), S]),
    case("rush-into-the-trial", (1, 10, 1), [("run", "F"), T(10), ("rush", 8), S, ("run", "F"), ("rush", 3), T(25), ("rush", 12), S]),
    case("rush-three-trials", (2, 7, 3), [("run", "FF"), T(7), ("rush", 12), S, ("run", "FF"), T(14), ("rush", 2), S]),
    case("ask-one-trial", (1, 10, 1), [("run", "F"), T(10), ASK, S, ("run", "F"), T(20), ASK, S]),
    case("ask-more-trials", (1, 10, 4), [("run", "F"), T(10), ASK, S, ("run", "FS"), S]),
    rand_case("random-one-by-one", (3, 6, 2), 300, 0.0),
    rand_case("random-overlapping", (2, 5, 2), 300, 0.3),
    rand_case("random-many-trials", (4, 9, 5), 400, 0.32),
]
(here / "tests.json").write_text("[\n" + ",\n".join(json.dumps(t, separators=(",", ":")) for t in tests) + "\n]\n")
print(len(tests), "tests")
