"""Regenerates tests.json deterministically from the Python reference solution, cross-checked
against a plain list of files from which every number is added up afresh."""
import json, random, importlib.util, pathlib

here = pathlib.Path(__file__).parent
spec = importlib.util.spec_from_file_location("solution", here / "solution.py")
mod = importlib.util.module_from_spec(spec); spec.loader.exec_module(mod)

def brute(quotas, calls):
    files = []  # [owner, name, size]
    share = {i: [q] for i, q in enumerate(quotas)}  # active member -> quotas held
    saved, out = {}, []
    free = lambda m: sum(share[m]) - sum(f[2] for f in files if f[0] == m)
    for name, args in calls:
        answer = -1
        if name == "upload":
            m, title, size = args
            if m in share and all(f[1] != title for f in files) and sum(f[2] for f in files if f[0] == m) + size <= sum(share[m]):
                files.append([m, title, size]); answer = free(m)
        elif name == "remove":
            for f in [f for f in files if f[1] == args[0]]: files.remove(f); answer = f[2]
        elif name == "largest":
            left, answer = [f for f in files if f[1][:len(args[0])] == args[0]], []
            while left and len(answer) < args[1]:
                top = max(f[2] for f in left)
                answer.append(min(f[1] for f in left if f[2] == top))
                left = [f for f in left if f[1] != answer[-1]]
        elif name == "merge":
            a, b = args
            if a != b and a in share and b in share:
                share[a] += share.pop(b); answer = None
                for f in files: f[0] = a if f[0] == b else f[0]
                answer = free(a)
        elif name == "backup":
            if args[0] in share:
                saved[args[0]] = [tuple(f) for f in files if f[0] == args[0]]; answer = len(saved[args[0]])
        elif args[0] in share and args[0] in saved:
            others = [f for f in files if f[0] != args[0]]
            back = [[args[0], t, s] for _, t, s in saved[args[0]] if t not in [f[1] for f in others]]
            files, answer = others + back, len(back)
            assert free(args[0]) >= 0
        out.append(answer)
    return out


def case(id, hidden, quotas, calls, explanation=None):
    calls = [(name, list(args)) for name, *args in calls]
    o = mod.SharedDrive(list(quotas))
    got = [getattr(o, name)(*args) for name, args in calls]
    assert got == brute(quotas, calls), id
    t = {"id": id, "hidden": hidden, "ctorArgs": [list(quotas)], "calls": [{"method": n, "args": a} for n, a in calls], "expected": got}
    if explanation: t["explanation"] = explanation
    return t


def rand(rng, n, members, names, size, quota, weights, letters="ab", longest=4, top=5):
    """weights: upload, remove, largest, merge, backup, restore."""
    pool = sorted({"".join(rng.choice(letters) for _ in range(rng.randint(1, longest))) for _ in range(names)})
    calls = []
    for kind in rng.choices(["upload", "remove", "largest", "merge", "backup", "restore"], weights, k=n):
        who, name = rng.randrange(members), rng.choice(pool)
        calls.append({"upload": (kind, who, name, rng.randint(1, size)), "remove": (kind, name), "merge": (kind, who, rng.randrange(members)),
                      "largest": (kind, name[:rng.randint(0, 2)], rng.randint(1, top))}.get(kind, (kind, who)))
    return [rng.randint(1, quota) for _ in range(members)], calls


rng = random.Random(376)
for _ in range(400):  # not written out
    case("check", True, *rand(rng, 50, 4, 8, 6, 25, (10, 3, 3, 1, 3, 3)))

tests = [
    case("s1", False, [100, 50], [("upload", 0, "plan", 40), ("upload", 0, "photo", 30), ("upload", 1, "plan", 5), ("upload", 1, "playlist", 40), ("largest", "pl", 5),
                                  ("backup", 0), ("remove", "photo"), ("upload", 1, "photo", 10), ("restore", 0), ("merge", 0, 1), ("restore", 0), ("largest", "", 5)],
         "The first restore skips photo, which member 1 owns by then. After the merge nobody else owns a file, so the second restore brings back both, and playlist is gone."),
    case("s2", False, [20, 20], [("upload", 0, "map", 21), ("upload", 0, "map", 20), ("upload", 1, "maps", 20), ("upload", 1, "a", 1), ("largest", "map", 1), ("largest", "map", 2), ("largest", "x", 2)],
         "map does not fit at size 21 but does at 20. maps has the same size, and map comes first in the alphabet."),
    case("s3", False, [10, 10, 10], [("restore", 0), ("backup", 0), ("upload", 0, "draft", 4), ("merge", 1, 0), ("merge", 1, 1), ("upload", 0, "note", 1), ("restore", 0), ("remove", "draft"), ("upload", 1, "draft", 20)],
         "Member 0 has no backup at first. After the merge it is not active, and member 1 has a quota of 20, all of it free again once draft is removed."),
    case("h-empty-backup", True, [9], [("backup", 0), ("upload", 0, "a", 9), ("restore", 0), ("largest", "", 3), ("restore", 0), ("upload", 0, "b", 9)]),
    case("h-backup-is-a-copy", True, [30, 5], [("upload", 0, "a", 10), ("upload", 0, "b", 5), ("backup", 0), ("remove", "a"), ("upload", 0, "a", 3), ("upload", 0, "c", 20), ("restore", 0),
                                               ("largest", "", 9), ("remove", "b"), ("remove", "a"), ("upload", 0, "b", 30), ("restore", 0), ("upload", 0, "d", 16), ("upload", 0, "d", 15), ("remove", "a")]),
    case("h-backup-replaced", True, [30], [("upload", 0, "a", 10), ("backup", 0), ("remove", "a"), ("upload", 0, "b", 7), ("backup", 0), ("remove", "b"), ("restore", 0), ("largest", "", 5)]),
    case("h-merge-chain", True, [5, 6, 7, 8], [("upload", 0, "a", 5), ("upload", 1, "b", 2), ("backup", 0), ("backup", 1), ("merge", 1, 0), ("merge", 0, 1), ("merge", 2, 0), ("merge", 2, 1), ("backup", 1), ("restore", 1),
                                               ("restore", 2), ("remove", "a"), ("upload", 2, "c", 16), ("merge", 3, 2), ("merge", 2, 3), ("backup", 3), ("remove", "c"), ("upload", 3, "d", 24), ("restore", 3), ("largest", "", 9)]),
    case("h-taken-then-freed", True, [10, 10], [("upload", 0, "a", 6), ("upload", 0, "b", 4), ("backup", 0), ("remove", "a"), ("upload", 1, "a", 1), ("restore", 0), ("upload", 0, "c", 7), ("upload", 0, "c", 6),
                                                ("remove", "a"), ("restore", 0), ("largest", "", 3)]),
    case("h-max", True, [10**7] * 100, [("merge", 0, i) for i in range(1, 100)] + [("upload", 0, "z", 10**7), ("backup", 0), ("restore", 0), ("upload", 0, "y", 1)]),
]
for i, a in enumerate([(60, 3, 8, 6, 25, (10, 3, 3, 1, 3, 3)), (200, 6, 12, 10, 60, (12, 3, 4, 0.3, 3, 3)), (300, 10, 14, 5, 40, (12, 3, 4, 0.2, 2, 2)), (300, 4, 20, 40, 400, (12, 5, 4, 0.1, 1, 2))]):
    tests.append(case(f"h-rand-{i}", True, *rand(rng, *a)))
tests.append(case("h-large", True, *rand(rng, 1500, 40, 900, 10**5, 10**7, (20, 3, 3, 0.15, 1, 1), "abcdefgh", 8, 6)))
(here / "tests.json").write_text(json.dumps(tests, separators=(",", ":")) + "\n")
print(len(tests), "tests")
