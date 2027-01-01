"""Regenerates tests.json deterministically from the Python reference solution, cross-checked
against workers that are moved on second by second and pixel by pixel."""
import json, random, importlib.util, pathlib

here = pathlib.Path(__file__).parent
spec = importlib.util.spec_from_file_location("solution", here / "solution.py")
mod = importlib.util.module_from_spec(spec); spec.loader.exec_module(mod)

def brute(workers, calls):
    jobs, desks, out, clock = [], [None] * workers, [], 0  # desk: [job, step, seconds left in the step]

    def seat():
        for d in range(workers):
            if desks[d] is None:
                free = [j for j in jobs if j["state"] == "waiting"]
                if free:
                    free[0]["state"] = "running"
                    desks[d] = [free[0], 0, len(free[0]["strip"])]

    for name, now, *rest in calls:
        while clock < now:
            clock += 1
            for d, desk in enumerate(desks):
                if desk is None: continue
                desk[2] -= 1
                if desk[2]: continue
                job, s, _ = desk
                old = job["strip"]; n = len(old); step = job["steps"][s]
                job["strip"] = "".join(
                    old[n - 1 - i] if step == "mirror" else old[(i + 1) % n] if step == "roll" else "9876543210"[int(old[i])] for i in range(n))
                if job["state"] == "stopping": job["state"] = "cancelled"; desks[d] = None
                elif s + 1 == len(job["steps"]): job["state"] = "done"; desks[d] = None
                else: desks[d] = [job, s + 1, n]
            seat()
        if name == "submit":
            jobs.append({"strip": rest[0], "steps": rest[1], "state": "waiting"}); out.append(len(jobs) - 1)
        else:
            job = jobs[rest[0]]; was = job["state"]
            if name == "status": out.append(was)
            elif name == "result": out.append(job["strip"] if was == "done" else "")
            else:
                out.append(was in ("waiting", "running"))
                job["state"] = {"waiting": "cancelled", "running": "stopping"}.get(was, was)
        seat()
    return out


def case(id, hidden, workers, calls, explanation=None):
    assert 1 <= workers <= 1000 and 1 <= len(calls) <= 2 * 10**4
    last = made = 0
    for name, now, *rest in calls:
        assert last <= now <= 10**9; last = now
        if name == "submit":
            assert 1 <= len(rest[0]) <= 20 and rest[0].isdigit() and 1 <= len(rest[1]) <= 10 and set(rest[1]) <= {"mirror", "negative", "roll"}; made += 1
        else: assert 0 <= rest[0] < made
    lab = mod.StripLab(workers)
    got = [getattr(lab, name)(*args) for name, *args in json.loads(json.dumps(calls))]
    if last <= 20000 and len(calls) <= 400: assert got == brute(workers, calls), id
    t = {"id": id, "hidden": hidden, "ctorArgs": [workers], "calls": [{"method": name, "args": args} for name, *args in calls], "expected": got}
    if explanation: t["explanation"] = explanation
    return t


STEPS = ["mirror", "negative", "roll"]


def rand(rng, n, gap, length, steps, p_submit, p_cancel, recent):
    calls, now, made = [], 0, 0
    for _ in range(n):
        now += rng.randint(0, gap)
        if not made or rng.random() < p_submit:
            calls.append(("submit", now, "".join(rng.choices("0123456789", k=rng.randint(1, length))), rng.choices(STEPS, k=rng.randint(1, steps)))); made += 1
        else:
            name = "cancel" if rng.random() < p_cancel else rng.choice(["status", "status", "result"])
            calls.append((name, now, rng.randrange(max(0, made - recent), made)))
    return calls


rng = random.Random(37)
for _ in range(1500):
    case("fuzz", True, rng.randint(1, 4), rand(rng, rng.randint(1, 40), rng.choice([1, 2, 5]), rng.randint(1, 5), rng.randint(1, 4), 0.35, rng.random(), rng.choice([2, 5, 40])))

later = [("submit", i, "12", ["mirror", "roll"]) for i in range(5)]
tests = [
    case("s1", False, 1, [("submit", 0, "127", ["mirror", "negative"]), ("submit", 1, "40", ["roll"]), ("status", 2, 1), ("cancel", 3, 0), ("status", 5, 0),
                          ("status", 6, 0), ("status", 6, 1), ("result", 8, 1), ("cancel", 8, 1)],
         "Job 0 is cancelled during its second step, which ends at 6. Job 1 starts at 6 and is done at 8, so the last cancel comes too late."),
    case("s2", False, 2, [("submit", 0, "12345", ["negative", "roll"]), ("submit", 0, "90", ["mirror"]), ("submit", 0, "555", ["negative"]), ("submit", 1, "7", ["roll"]),
                          ("status", 1, 2), ("cancel", 1, 2), ("status", 2, 3), ("result", 3, 3), ("status", 3, 0), ("result", 10, 0)],
         "Job 1 ends at 2. Job 2 was cancelled while waiting, so the free worker starts job 3, which is done at 3, long before job 0."),
    case("s3", False, 1, [("submit", 5, "08", ["negative"]), ("cancel", 6, 0), ("cancel", 6, 0), ("status", 6, 0), ("status", 7, 0), ("result", 7, 0)],
         "The only step is under way at 6 and ends at 7. The first cancel has returned true, so the job is cancelled and has no result."),
    case("h-long-silence", True, 1, later + [("status", 10**9, i) for i in range(5)] + [("result", 10**9, i) for i in range(5)]),
    case("h-start-is-end-of-last", True, 1, [("submit", 0, "1234567890", ["roll"] * 3), ("submit", 3, "55", ["negative"]), ("submit", 4, "66", ["mirror"]),
                                            ("status", 33, 2), ("result", 33, 1), ("status", 34, 2)]),
    case("h-cancel-queue", True, 1, [("submit", 0, "1234", ["roll", "mirror"])] + [("submit", 1, "12", ["roll"])] * 5 + [("cancel", 2, i) for i in (1, 2, 4, 4)]
         + [("status", 8, 3), ("status", 10, 5), ("result", 12, 5), ("cancel", 12, 5), ("cancel", 12, 1)]),
    case("h-cancel-at-boundaries", True, 3, [("submit", 0, "123", ["negative"] * 3)] * 3 + [("cancel", 0, 0), ("cancel", 3, 1), ("status", 3, 0), ("status", 5, 1),
                                            ("status", 6, 1), ("cancel", 8, 2), ("status", 8, 2), ("status", 9, 2), ("result", 9, 2)]),
    case("h-worker-freed-once", True, 1, [("submit", 0, "1234", ["roll", "roll"]), ("submit", 0, "1234", ["mirror"]), ("submit", 0, "9", ["roll"]), ("submit", 0, "8", ["roll"]),
                                         ("cancel", 1, 0), ("status", 4, 1), ("status", 4, 2), ("status", 8, 2), ("status", 8, 3), ("status", 9, 3)]),
    case("h-many-workers", True, 1000, [("submit", 10**9 - 20, "0123456789", ["mirror", "negative"])] * 20 + [("status", 10**9 - 1, 19), ("result", 10**9, 19), ("cancel", 10**9, 0)]),
]
for i, (w, a) in enumerate([(1, (40, 2, 4, 3, 0.4, 0.3, 5)), (2, (150, 3, 6, 5, 0.4, 0.4, 6)), (5, (300, 2, 8, 6, 0.5, 0.3, 20)), (3, (400, 20, 20, 10, 0.4, 0.5, 4))]):
    tests.append(case(f"h-rand-{i}", True, w, rand(rng, *a)))
tests.append(case("h-large", True, 40, rand(rng, 1000, 900000, 20, 10, 0.5, 0.4, 10)))
tests.append(case("h-large-busy", True, 7, rand(rng, 900, 3, 20, 5, 0.6, 0.3, 300)))
(here / "tests.json").write_text(json.dumps(tests, separators=(",", ":")) + "\n")
print(len(tests), "tests")
