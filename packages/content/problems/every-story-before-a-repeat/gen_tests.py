"""Regenerates tests.json deterministically from the Python reference solution, cross-checked
against a scan over all stories for every night."""
import itertools, json, random, re, importlib.util, pathlib

here = pathlib.Path(__file__).parent
spec = importlib.util.spec_from_file_location("solution", here / "solution.py")
mod = importlib.util.module_from_spec(spec); spec.loader.exec_module(mod)


def brute(titles, votes, ops):
    now, nights, out = list(votes), [0] * len(titles), []  # nights[i]: how often story i was told
    for op in ops:
        if op:
            now[titles.index(op[0])] = op[1]; out.append(None); continue
        behind = [i for i in range(len(titles)) if nights[i] == min(nights)]
        best = sorted((titles[i], i) for i in behind if now[i] == max(now[j] for j in behind))[0][1]
        nights[best] += 1
        out.append(titles[best])
    return out


def case(id, hidden, titles, votes, ops, explanation=None):
    """An op is (title, count) for vote, or None for tell."""
    assert 1 <= len(titles) == len(votes) <= 5 * 10**4 and len(set(titles)) == len(titles) and len(ops) <= 10**5, id
    assert all(re.fullmatch("[a-z]{1,10}", t) for t in titles) and all(op[0] in titles for op in ops if op), id
    assert all(0 <= v <= 10**9 for v in votes + [op[1] for op in ops if op]), id
    o = mod.StoryNights(list(titles), list(votes))
    got = [o.vote(*op) if op else o.tell() for op in ops]
    if len(titles) <= 60: assert got == brute(titles, votes, ops), id
    t = {"id": id, "hidden": hidden, "ctorArgs": [titles, votes],
         "calls": [{"method": "vote", "args": list(op)} if op else {"method": "tell", "args": []} for op in ops], "expected": got}
    if explanation: t["explanation"] = explanation
    return t


def rand(rng, n, count, p_tell, top, letters="abcdefghijklmnopqrstuvwxyz", size=3):
    titles = rng.sample(["".join(p) for k in range(1, size + 1) for p in itertools.product(letters, repeat=k)], n)
    ops = [None if rng.random() < p_tell else (rng.choice(titles), rng.randint(0, top)) for _ in range(count)]
    return titles, [rng.randint(0, top) for _ in titles], ops


N = None
rng = random.Random(42)
B = 10**9
tests = [
    case("s1", False, ["moon", "otter", "anchor"], [6, 8, 2], [N, ("anchor", 7), ("otter", 50), N, N, N],
         "otter was told on the first night, so its 50 votes count only in the second round."),
    case("s2", False, ["pea", "fox", "foxes"], [3, 3, 3], [N, N, ("foxes", 9), N, N, N],
         "With equal votes the titles go alphabetically: fox, foxes, and then pea, the last one of the round. In the next round foxes has 9 votes and fox comes before pea."),
    case("s3", False, ["solo"], [0], [N, N, ("solo", 4), N], "With a single story every night is a whole round."),
    case("h-there-and-back", True, ["a", "b", "c"], [5, 4, 3], [("a", 7), ("a", 5), ("a", 7), N, N, ("b", 9), ("b", 4), N, N, N, N, N]),
    case("h-vote-down", True, ["a", "b", "c"], [9, 8, 7], [("a", 1), N, N, ("a", 0), N, N, N, N]),
    case("h-told-then-down", True, ["a", "b", "c"], [9, 8, 7], [N, ("a", 1), N, N, N, N, N]),
    case("h-vote-between-rounds", True, ["a", "b"], [2, 1], [N, N, ("b", 5), ("a", 4), N, ("b", 0), N, N, N]),
    case("h-same-votes-again", True, ["x", "y"], [1, 1], [("x", 1), ("y", 1), N, ("x", 1), N, N, N, N]),
    case("h-ends-of-range", True, ["p", "q", "r"], [0, B, 0], [N, ("p", B), ("r", B), ("p", 0), N, N, N, N, N]),
    case("h-votes-only", True, ["u", "v"], [3, 4], [("u", 5), ("v", 6), ("u", 7)]),
]
for i, a in enumerate([(3, 40, 0.5, 3), (5, 150, 0.4, 5, "ab"), (20, 400, 0.6, 8, "abc"), (60, 500, 0.5, 30), (40, 500, 0.9, B)]):
    tests.append(case(f"h-rand-{i}", True, *rand(rng, *a)))
tests.append(case("h-large", True, *rand(rng, 4500, 2600, 0.9, 10**4)))
(here / "tests.json").write_text(json.dumps(tests, separators=(",", ":")) + "\n")
print(len(tests), "tests")
