"""Regenerates tests.json deterministically from the Python reference solution, cross-checked
against a dock that counts down second by second."""
import json, random, importlib.util, pathlib

here = pathlib.Path(__file__).parent
spec = importlib.util.spec_from_file_location("solution", here / "solution.py")
mod = importlib.util.module_from_spec(spec); spec.loader.exec_module(mod)

EVENTS = ["insert", "bolt_in", "remove", "unlock", "bolt_out", "reset", "tamper"]


def brute(move, grace, calls):
    now, s, left, log, out = 0, "EMPTY", None, [], []
    def go(to):
        nonlocal s, left
        s = to; left = move if to in ("LOCKING", "UNLOCKING") else grace if to == "RELEASED" else None
        log.append(f"{now} {to}")
    for c in calls:
        if c[0] == "history":
            out.append(log[:]); continue
        while now < c[1]:
            now += 1
            if left is not None:
                left -= 1
                if left == 0: go({"LOCKING": "UNLOCKING", "UNLOCKING": "FAULT", "RELEASED": "LOCKING"}[s])
        if c[0] == "state":
            out.append(s); continue
        e, to = c[2], None
        if s == "FAULT": to = "EMPTY" if e == "reset" else None
        elif e == "tamper": to = "FAULT"
        elif e == "remove": to = {"EMPTY": None, "LOCKING": "EMPTY", "RELEASED": "EMPTY"}.get(s, "FAULT")
        elif s == "EMPTY" and e == "insert": to = "LOCKING"
        elif s == "LOCKING" and e == "bolt_in": to = "LOCKED"
        elif s == "LOCKED" and e == "unlock": to = "UNLOCKING"
        elif s == "UNLOCKING" and e == "bolt_out": to = "RELEASED"
        if to: go(to)
        out.append(to is not None)
    return out


def case(id, hidden, move, grace, calls, explanation=None):
    o = mod.DockLock(move, grace)
    got = [getattr(o, m)(*a) for m, *a in calls]
    if max([c[1] for c in calls if len(c) > 1]) <= 10**5: assert got == brute(move, grace, calls), id
    t = {"id": id, "hidden": hidden, "ctorArgs": [move, grace], "calls": [{"method": m, "args": a} for m, *a in calls], "expected": got}
    if explanation: t["explanation"] = explanation
    return t


def h(*events): return [["handle", t, e] for t, e in events]


def rand(rng, n, move, grace, gaps, p_valid, p_state=0.15):
    o, t, calls = mod.DockLock(move, grace), 0, []
    for _ in range(n):
        t += rng.choice(gaps)
        s = o.state(t)
        if rng.random() < p_state:
            calls.append(["state", t]); continue
        valid = [e for a, e in mod.DockLock.NEXT if a == s and (e != "tamper" or rng.random() < 0.1)]
        e = rng.choice(valid) if valid and rng.random() < p_valid else rng.choice(EVENTS)
        o.handle(t, e); calls.append(["handle", t, e])
    return move, grace, calls + [["history"]]


rng = random.Random(670)
TO = {"EMPTY": [], "LOCKING": ["insert"], "LOCKED": ["insert", "bolt_in"], "UNLOCKING": ["insert", "bolt_in", "unlock"],
      "RELEASED": ["insert", "bolt_in", "unlock", "bolt_out"], "FAULT": ["tamper"]}
pairs = []
for s, path in TO.items():
    for e in EVENTS:
        t = pairs[-1][1] if pairs else 0
        pairs += h((t, "tamper"), (t, "reset"), *[(t, p) for p in path]) + [["state", t], ["handle", t + 1, e], ["state", t + 1]]
tests = [
    case("s1", False, 5, 30, h((10, "insert"), (12, "unlock"), (13, "bolt_in"), (50, "unlock"), (52, "bolt_out")) + [["state", 81], ["state", 90], ["history"]],
         "Released at 52, the dock waits until 82 and then locks again. No bolt_in comes, so at 87 it starts pulling the bolt back; that would time out at 92."),
    case("s2", False, 4, 10, h((0, "insert"), (4, "bolt_in"), (8, "bolt_out"), (9, "reset"), (9, "insert")) + [["history"]],
         "The timeouts at 4 and at 8 come before the events of the same second. At 4 the dock is already UNLOCKING and ignores bolt_in; at 8 it is in FAULT and ignores bolt_out. After the reset a new bike can be locked."),
    case("s3", False, 3, 100, h((1, "insert"), (2, "bolt_in"), (20, "remove"), (21, "insert"), (22, "tamper"), (23, "reset")) + [["state", 1000], ["history"]],
         "Taking the bike while it is LOCKED is a fault. In FAULT both insert and tamper are ignored and only reset helps."),
    case("h-untouched", True, 1, 1, [["history"], ["state", 0], ["state", 10**9], ["handle", 10**9, "remove"], ["history"]]),
    case("h-chain", True, 7, 20, h((1, "insert"), (2, "bolt_in"), (3, "unlock"), (4, "bolt_out"), (500, "reset")) + [["history"]]),
    case("h-ignored-keeps-timer", True, 10, 10, h((0, "insert"), (6, "insert"), (9, "bolt_out"), (10, "bolt_in"), (15, "unlock"), (19, "bolt_out"), (28, "insert"), (29, "remove")) + [["history"]]),
    case("h-just-in-time", True, 10, 10, h((0, "insert"), (9, "bolt_in"), (20, "unlock"), (29, "bolt_out"), (38, "remove")) + [["history"]]),
    case("h-locked-has-no-timeout", True, 1, 1, h((5, "insert"), (5, "bolt_in")) + [["state", 10**5], ["handle", 10**5, "unlock"], ["history"], ["state", 10**5 + 1], ["history"]]),
    case("h-largest", True, 10**9, 10**9, h((10**9 - 1, "insert"), (10**9, "remove"), (10**9, "insert")) + [["state", 10**9], ["history"]]),
    case("h-far-apart", True, 300_000_000, 50_000_000, h((7, "insert"), (8, "bolt_in"), (9, "unlock"), (10, "bolt_out")) + [["state", 10**9], ["history"]]),
    case("h-every-pair", True, 50, 50, pairs + [["history"]]),
]
for i, a in enumerate([(80, 3, 5, [0, 1, 2], 0.7), (200, 1, 1, [0, 1, 1, 3], 0.8), (300, 6, 4, [0, 1, 2, 30], 0.9), (400, 20, 50, [1, 5, 20, 50], 0.5)]):
    tests.append(case(f"h-rand-{i}", True, *rand(rng, *a)))
tests.append(case("h-large", True, *rand(rng, 1600, 100_000, 250_000, [1, 50_000, 99_999, 100_000, 250_000, 1_000_000], 0.85)))
(here / "tests.json").write_text(json.dumps(tests, separators=(",", ":")) + "\n")
print(len(tests), "tests")
