"""Writes tests.json for somebody-has-the-ladder. Every expected value comes from Model, a slow restatement of the
rules that keeps one record per member and tool; solution.py must agree. Run: python3 gen_tests.py"""
import json
import pathlib
import random

from solution import ToolLibrary

here = pathlib.Path(__file__).parent
rng = random.Random(631)


class Model:
    def __init__(self, copies, supporter):
        self.copies, self.sup = copies, supporter
        self.day = 1
        self.clock = 0
        self.rec = {}  # (member, tool) -> (state, day, moment)

    def of(self, tool, state):
        return [k for k, r in self.rec.items() if k[1] == tool and r[0] == state]

    def settle(self, tool):
        while True:
            waiting = self.of(tool, "wait")
            used = len(self.of(tool, "shelf")) + len(self.of(tool, "loan"))
            if not waiting or used == self.copies[tool]:
                return
            first = min(waiting, key=lambda k: self.rec[k][2])
            self.rec[first] = ("shelf", self.day, 0)

    def request(self, m, t):
        if (m, t) in self.rec:
            return "refused"
        self.clock += 1
        self.rec[m, t] = ("wait", self.day, self.clock)
        self.settle(t)
        return {"shelf": "ready", "wait": "waiting"}[self.rec[m, t][0]]

    def collect(self, m, t):
        loans = sum(k[0] == m and r[0] == "loan" for k, r in self.rec.items())
        if self.rec.get((m, t), "-")[0] != "shelf" or loans == (4 if self.sup[m] else 2):
            return False
        self.rec[m, t] = ("loan", self.day, 0)
        return True

    def giveBack(self, m, t):
        if self.rec.get((m, t), "-")[0] != "loan":
            return -1
        start = self.rec.pop((m, t))[1]
        self.settle(t)
        return min(300, 50 * sum(d % 7 != 0 for d in range(start + 8, self.day + 1)))

    def cancel(self, m, t):
        if self.rec.get((m, t), "-")[0] not in ("shelf", "wait"):
            return False
        del self.rec[m, t]
        self.settle(t)
        return True

    def nextDay(self):
        self.day += 1
        for k in [k for k, r in self.rec.items()
                  if r[0] == "shelf" and self.day - r[1] > (5 if self.sup[k[0]] else 2)]:
            del self.rec[k]
        for t in range(len(self.copies)):
            self.settle(t)

    def place(self, m, t):
        if self.rec.get((m, t), "-")[0] != "wait":
            return 0
        return sum(self.rec[k][2] <= self.rec[m, t][2] for k in self.of(t, "wait"))

    def report(self, t):
        shelf, loan = len(self.of(t, "shelf")), len(self.of(t, "loan"))
        return [self.copies[t] - shelf - loan, shelf, loan, len(self.of(t, "wait"))]


def case(cid, copies, supporter, calls, explanation=None):
    assert 1 <= len(copies) <= 20 and all(1 <= c <= 5 for c in copies) and 1 <= len(supporter) <= 50
    assert 1 <= len(calls) <= 1000
    assert all(0 <= a[0] < len(supporter) and 0 <= a[1] < len(copies) for _, *a in calls if len(a) == 2)
    model, real = Model(copies, supporter), ToolLibrary(copies, supporter)
    expected = [getattr(model, name)(*args) for name, *args in calls]
    got = [getattr(real, name)(*args) for name, *args in calls]
    assert got == expected, cid
    t = {"id": cid, "hidden": explanation is None, "ctorArgs": [copies, supporter],
         "calls": [{"method": name, "args": args} for name, *args in calls], "expected": expected}
    if explanation:
        t["explanation"] = explanation
    return t


def rand_calls(tools, members, n, day_share=0.12):
    out = []
    for _ in range(n):
        m, t = rng.randrange(members), rng.randrange(tools)
        if rng.random() < day_share:
            out.append(("nextDay",))
            continue
        name = rng.choices(["request", "collect", "giveBack", "cancel", "place", "report"],
                           [8, 6, 5, 1, 2, 3])[0]
        out.append((name, t) if name == "report" else (name, m, t))
    return out


def rand_case(cid, tools, members, n, share, day_share=0.12):
    copies = [rng.randint(1, 2) for _ in range(tools)]
    return case(cid, copies, [rng.random() < share for _ in range(members)],
                rand_calls(tools, members, n, day_share))


DAY = ("nextDay",)
for _ in range(1500):  # small random worlds: the model and the solution must agree
    rand_case("x", rng.randint(1, 3), rng.randint(1, 5), 60, rng.random(), 0.2)

tests = [
    case("s1-waiting", [1], [False, False],
         [("request", 0, 0), ("request", 1, 0), ("collect", 0, 0), ("place", 1, 0), ("giveBack", 0, 0),
          ("report", 0), ("collect", 1, 0)],
         "Member 0 gets the only copy and member 1 waits, first on the list. When the copy comes back it goes on the shelf for member 1, who collects it."),
    case("s2-fee", [2], [False, False],
         [("request", 0, 0), ("collect", 0, 0)] + [DAY] * 7 + [("request", 1, 0), ("collect", 1, 0)] + [DAY] * 7
         + [("giveBack", 0, 0), ("giveBack", 1, 0), ("giveBack", 1, 0)],
         "The first loan begins on day 1 and is due on day 8. On day 15 it is 7 days late, one of them a Sunday (day 14): 6 * 50 = 300. The second is due on day 15 and costs nothing. After that there is no loan left."),
    case("s3-not-collected", [1, 1], [True, False, False],
         [("request", 0, 0), ("request", 1, 1), ("request", 2, 1), DAY, DAY, ("report", 1), DAY, ("report", 1),
          ("collect", 1, 1), ("collect", 2, 1), ("collect", 0, 0)],
         "Member 1 has tool 1 on the shelf from day 1 and may collect it up to day 3. On day 4 it goes to member 2, who waits for it. Member 0 is a supporter, and has until day 6 to collect tool 0."),
    case("supporter-first-same-tool", [2], [True, False, False, True],
         [("request", 0, 0), ("request", 1, 0), ("request", 2, 0), ("request", 3, 0), DAY, DAY, ("place", 3, 0), DAY,
          ("place", 3, 0), ("report", 0), DAY, DAY, DAY, ("report", 0), ("collect", 3, 0), ("collect", 2, 0)]),
    case("only-ordinary", [1, 1], [False] * 4,
         [("request", 0, 0), ("request", 1, 1), DAY, ("request", 2, 1), ("request", 3, 0), DAY, ("collect", 0, 0),
          DAY, ("report", 0), ("report", 1), ("collect", 2, 1), ("collect", 1, 1), DAY, DAY, DAY, ("report", 0)]),
    case("limits", [1] * 6, [False, True],
         [(w, m, t) for m, ts in ((0, range(3)), (1, range(3, 6))) for t in ts for w in ("request", "collect")]
         + [("request", 1, 2), ("giveBack", 0, 0), ("collect", 0, 2), ("request", 1, 0), ("collect", 1, 0),
            ("request", 1, 1), ("giveBack", 0, 1), ("collect", 1, 1), ("report", 1), ("report", 2)]),
    case("cancel", [1], [True, False, False, False],
         [("request", 0, 0), ("request", 1, 0), ("request", 2, 0), ("request", 3, 0), ("cancel", 2, 0), ("place", 3, 0),
          ("cancel", 0, 0), ("cancel", 0, 0), ("report", 0), ("place", 3, 0), DAY, DAY, DAY, ("report", 0),
          ("collect", 3, 0), ("request", 3, 0), ("cancel", 3, 0)]),
    case("fee-around-sundays", [5], [False] * 5,
         [c for m in range(5) for c in (("request", m, 0), ("collect", m, 0), DAY)] + [DAY] * 3
         + [c for m in range(5) for c in (("giveBack", m, 0), DAY, DAY)]),
    case("passed-along", [1, 1], [True, False, False, False, False],
         [("request", 0, 1)] + [("request", m, 0) for m in range(1, 5)]
         + [c for _ in range(14) for c in (DAY, ("report", 0), ("report", 1), ("place", 4, 0))]),
]
tests += [
    rand_case("random-small-1", 2, 4, 120, 0.5, 0.2),
    rand_case("random-small-2", 3, 6, 200, 0.3, 0.2),
    rand_case("random-supporters", 4, 8, 400, 1.0),
    rand_case("random-ordinary", 4, 8, 400, 0.0),
    rand_case("random-busy", 3, 20, 900, 0.5, 0.06),
    rand_case("large", 20, 50, 1000, 0.4, 0.05),
]
(here / "tests.json").write_text("[\n" + ",\n".join(json.dumps(t, separators=(",", ":")) for t in tests) + "\n]\n")
print(len(tests), "tests")
