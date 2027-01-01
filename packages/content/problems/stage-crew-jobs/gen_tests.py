"""Regenerates tests.json deterministically from the Python reference solution, cross-checked
against a comparison of any two jobs: by the rule between a job and its part if one contains the
other, otherwise by the two different jobs on their ways up from the same parent."""
import json, random, importlib.util, pathlib
from functools import cmp_to_key

here = pathlib.Path(__file__).parent
spec = importlib.util.spec_from_file_location("solution", here / "solution.py")
mod = importlib.util.module_from_spec(spec); spec.loader.exec_module(mod)
NEVER = 10**9


def brute(texts, jobs):
    due = [NEVER if j[1] == -1 else j[1] for j in jobs]
    open_ = [i for i, j in enumerate(jobs) if j[0] == 0 and j[3] == -1]
    sheet = [i for i in open_ if not any(texts[k] == texts[i] and due[k] == due[i] and jobs[k][5] < jobs[i][5] for k in open_)]
    on = set(sheet)

    def way_down(i):
        way = [i]
        while jobs[way[-1]][2] in on: way.append(jobs[way[-1]][2])
        return way[::-1]

    ways = {i: way_down(i) for i in sheet}

    def compare(a, b):
        for x, y in zip(ways[a], ways[b]):
            if x == y: continue
            for p, q in [(due[x], due[y]), (jobs[y][4], jobs[x][4]), (jobs[x][5], jobs[y][5])]:
                if p != q: return -1 if p < q else 1
        la, lb = len(ways[a]), len(ways[b])
        if la < lb: return 1 if due[ways[b][la]] < due[a] else -1
        if la > lb: return -1 if due[ways[a][lb]] < due[b] else 1
        return 0

    return sorted(sheet, key=cmp_to_key(compare))


def case(id, hidden, texts, jobs, explanation=None):
    assert len(texts) == len(jobs) and len({j[5] for j in jobs}) == len(jobs) and all(1 <= len(t) <= 30 for t in texts)
    for i in range(len(jobs)):
        steps = 1
        while jobs[i][2] != -1 and steps <= 300: i = jobs[i][2]; steps += 1
        assert jobs[i][2] == -1, "chain too long or a cycle"
    got = mod.Solution().printOrder(list(texts), [list(j) for j in jobs])
    if len(jobs) <= 400: assert got == brute(texts, jobs), id
    t = {"id": id, "hidden": hidden, "ctorArgs": [], "calls": [{"method": "printOrder", "args": [texts, jobs]}], "expected": [got]}
    if explanation: t["explanation"] = explanation
    return t


VERBS = ["paint", "fix", "move", "test", "clean", "find", "hang", "label"]
THINGS = ["door", "lamp", "rope", "stairs", "curtain", "mask", "table", "fog box", "trapdoor", "flag"]


def rand(rng, n, days, things, top, busy, near):
    """`top`: chance of no parent, `busy`: chance of done and of taken, `near`: how close in the
    hidden order a parent is, where small values give deep chains."""
    place = list(range(n)); rng.shuffle(place)
    created = rng.sample(range(5 * n), n)
    texts, jobs = [""] * n, [[]] * n
    for k, i in enumerate(place):
        texts[i] = f"{rng.choice(VERBS)} {rng.choice(THINGS[:things])}" + (f" {rng.randint(1, n)}" if n > 300 else "")
        parent = -1 if k == 0 or rng.random() < top else place[rng.randint(max(0, k - near), k - 1)]
        jobs[i] = [int(rng.random() < busy), rng.randint(1, days) if rng.random() < 0.7 else -1, parent,
                   rng.randint(0, 9) if rng.random() < busy else -1, int(rng.random() < 0.4), created[i]]
    return texts, jobs


rng = random.Random(401)
for _ in range(2000):
    n = rng.randint(1, 9)
    t, j = rand(rng, n, 4, rng.choice([1, 10]), 0.3, rng.choice([0, 0.2]), rng.choice([2, 9]))
    assert mod.Solution().printOrder(t, j) == brute(t, j), (t, j)

demo_texts = ["hang the curtain", "find a ladder", "sew the hem", "paint the door", "paint the door", "test the lamps", "order bulbs", "buy cable"]
demo_jobs = [[0, 12, -1, -1, 0, 5], [0, 10, 0, -1, 0, 8], [0, -1, 0, -1, 1, 9], [0, -1, -1, -1, 0, 1],
             [0, -1, -1, -1, 1, 7], [0, 12, -1, -1, 1, 6], [0, 11, 5, 4, 0, 2], [0, 14, 6, -1, 0, 3]]
tests = [
    case("s1", False, demo_texts, demo_jobs,
         "Job 6 is taken and job 4 is a repeat. The top level is 5, 0, 7, 3, with job 1 printed before job 0 and job 2 after it."),
    case("s2", False, ["fix the ramp", "fix the ramp", "fix the ramp", "fix the ramp"],
         [[0, 3, -1, -1, 0, 20], [0, 3, -1, -1, 1, 30], [0, 4, -1, -1, 0, 40], [1, 3, -1, -1, 0, 10]],
         "Job 3 is done, so it does not count as a repeat. Jobs 0 and 1 share text and day, and 0 was created first. Job 2 has another day."),
    case("s3", False, ["build the tower", "cut the boards", "buy a saw", "sand the boards"],
         [[0, -1, -1, -1, 0, 1], [0, 9, 0, -1, 0, 2], [0, 9, 1, -1, 0, 3], [0, 5, 1, -1, 0, 4]],
         "Job 1 has a day and its parent 0 has none, so the block of job 1 comes before 0. In that block, job 3 is due earlier than job 1, and job 2 is due on the same day, so it comes after."),
    case("h-empty-sheet", True, ["sweep", "sweep"], [[1, 2, -1, -1, 0, 1], [0, 2, -1, 0, 0, 2]]),
    case("h-one", True, ["sweep"], [[0, 0, -1, -1, 0, 0]]),
    case("h-day-zero", True, ["a", "b", "c", "d"], [[0, -1, -1, -1, 1, 1], [0, 0, 0, -1, 0, 2], [0, 0, 1, -1, 0, 3], [0, -1, 1, -1, 1, 4]]),
    case("h-repeat-is-the-parent", True, ["lift", "lift", "oil the chain", "lift"], [[0, 5, -1, -1, 0, 9], [0, 5, -1, -1, 0, 2], [0, 1, 0, -1, 0, 3], [0, 5, 1, -1, 0, 1]]),
    case("h-deep-part-is-early", True, ["a", "b", "c", "d"], [[0, 10, -1, -1, 0, 1], [0, 20, 0, -1, 0, 2], [0, 1, 1, -1, 0, 3], [0, 9, -1, -1, 0, 4]]),
]
for i, a in enumerate([(12, 5, 10, 0.3, 0.1, 12), (40, 6, 10, 0.2, 0.1, 5), (40, 3, 1, 0.3, 0.1, 40), (150, 30, 10, 0.05, 0.02, 150), (400, 20, 10, 0.1, 0.05, 20)]):
    tests.append(case(f"h-rand-{i}", True, *rand(rng, *a)))
# One chain of 300 jobs, each due before or after the one above it.
chain = [[0, rng.randint(1, 1000) if i % 7 else -1, i - 1, -1, i % 2, 1000 - i] for i in range(300)]
tests.append(case("h-chain", True, [f"step {i}" for i in range(300)], chain))
tests.append(case("h-large", True, *rand(rng, 3000, 300, 10, 0.1, 0.05, 2500)))
(here / "tests.json").write_text(json.dumps(tests, separators=(",", ":")) + "\n")
print(len(tests), "tests")
