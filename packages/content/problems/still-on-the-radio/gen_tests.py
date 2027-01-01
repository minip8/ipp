"""Regenerates tests.json deterministically from the Python reference solution, cross-checked
against a scan over the whole history of calls."""
import json, random, importlib.util, pathlib

here = pathlib.Path(__file__).parent
spec = importlib.util.spec_from_file_location("solution", here / "solution.py")
mod = importlib.util.module_from_spec(spec); spec.loader.exec_module(mod)

def brute(silence, calls):
    listed, history, jobs, out = [], [], [], []
    for name, *args in calls:
        if name == "enlist":
            out.append(args[0] not in listed)
            if out[-1]: listed.append(args[0])
        elif name == "callIn":
            out.append(args[0] in listed)
            if out[-1]: history.append(args)
        else:
            ok = {r for r, t in history if args[0] - t <= silence}
            previous = jobs[-1] if jobs else 0
            out.append(min(ok, key=lambda r: (r <= previous, r)) if ok else -1)
            if ok: jobs.append(out[-1])
    return out


def case(id, hidden, silence, calls, explanation=None):
    assert 1 <= silence <= 10**9 and len(calls) <= 5 * 10**4
    times = [c[-1] for c in calls if c[0] != "enlist"]
    assert times == sorted(times) and all(0 <= t <= 10**9 for t in times), id
    assert all(1 <= c[1] <= 10**9 for c in calls if c[0] != "assign"), id
    o = mod.RadioDesk(silence)
    got = [getattr(o, name)(*args) for name, *args in calls]
    if len(calls) <= 1500: assert got == brute(silence, calls), id
    t = {"id": id, "hidden": hidden, "ctorArgs": [silence], "calls": [{"method": c[0], "args": list(c[1:])} for c in calls], "expected": got}
    if explanation: t["explanation"] = explanation
    return t


def rand(rng, n, riders, gap, jobs, top=None):
    """`jobs` is the share of assign calls; riders are drawn from 1 to `top`, and most enlist at the start."""
    pool = rng.sample(range(1, (top or riders * 2) + 1), riders)
    calls, t = [("enlist", r) for r in pool if rng.random() < 0.8], 0
    for _ in range(n):
        t += rng.randint(0, gap)
        r = rng.random()
        if r < jobs: calls.append(("assign", t))
        elif r < jobs + 0.05: calls.append(("enlist", rng.choice(pool)))
        else: calls.append(("callIn", rng.choice(pool), t))
    return calls


rng = random.Random(72)
E_, C, A = "enlist", "callIn", "assign"
tests = [
    case("s1", False, 10, [(E_, 7), (E_, 3), (A, 0), (C, 3, 1), (C, 7, 4), (A, 5), (A, 5), (A, 11), (A, 12), (A, 13), (C, 5, 13)],
         "At time 11 rider 3 was heard exactly 10 seconds ago, which still counts. From time 12 on only rider 7 is left. Rider 5 is not on the list."),
    case("s2", False, 5, [(E_, 1), (E_, 2), (E_, 3), (C, 1, 0), (C, 2, 0), (C, 3, 1), (A, 1), (A, 2), (C, 1, 6), (A, 6), (A, 6), (A, 6)],
         "Jobs go to 1 and 2. At time 6 rider 2 has been silent for 6 seconds, but the round still goes on after 2: rider 3 is next, then 1, then 3 again."),
    case("s3", False, 2, [(E_, 4), (E_, 4), (C, 4, 1), (C, 4, 3), (A, 5), (A, 6), (C, 4, 6), (A, 6)],
         "Rider 4 can enlist only once. The call at time 3 counts until time 5. At time 6 nobody is reachable, until rider 4 calls in again."),
    case("h-nobody", True, 1, [(A, 0), (C, 1, 0), (A, 0), (E_, 1), (A, 0), (A, 1)]),
    case("h-new-rider-time-zero", True, 100, [(E_, 1), (A, 0), (A, 50), (C, 1, 50), (A, 50)]),
    case("h-same-time-twice", True, 3, [(E_, 1), (E_, 2), (C, 1, 2), (C, 1, 2), (C, 2, 2), (A, 5), (A, 5), (A, 6), (C, 1, 6), (A, 6), (A, 9), (A, 10)]),
    case("h-dropouts-before-last", True, 4, [(E_, r) for r in range(1, 7)] + [(C, r, 0) for r in (1, 2)] + [(C, r, 3) for r in (3, 4, 5, 6)]
         + [(A, 3)] * 4 + [(A, 5)] * 5),
    case("h-joins-before-last", True, 50, [(E_, r) for r in (10, 20, 30)] + [(C, r, 0) for r in (10, 20, 30)] + [(A, 1), (A, 1), (E_, 5), (C, 5, 2)] + [(A, 2)] * 3
         + [(E_, 25), (C, 25, 3)] + [(A, 3)] * 6),
    case("h-minus-one-keeps-place", True, 2, [(E_, 1), (E_, 2), (E_, 3), (C, 1, 0), (C, 2, 0), (A, 0), (A, 0), (A, 9), (C, 1, 10), (C, 3, 10), (A, 10), (A, 10)]),
    case("h-extremes", True, 10**9, [(E_, 10**9), (E_, 1), (C, 10**9, 0), (A, 0), (C, 1, 10**9), (A, 10**9), (A, 10**9), (A, 10**9)]),
]
for i, (n, riders, silence, gap, jobs) in enumerate([(60, 4, 5, 2, 0.4), (200, 8, 12, 3, 0.4), (400, 25, 40, 4, 0.5), (450, 60, 100, 5, 0.3)]):
    tests.append(case(f"h-rand-{i}", True, silence, rand(rng, n, riders, gap, jobs)))
tests.append(case("h-large-churn", True, 400, rand(rng, 700, 200, 3, 0.35, 10**9)))
crew = rng.sample(range(1, 2000), 900)
large = [(E_, r) for r in crew] + [(C, r, i // 15) for i, r in enumerate(crew)]
large += [(A, 60 + i // 20) for i in range(1050)]
tests.append(case("h-large", True, 80, large))
if __name__ == "__main__":
    (here / "tests.json").write_text(json.dumps(tests, separators=(",", ":")) + "\n")
    print(len(tests), "tests")
