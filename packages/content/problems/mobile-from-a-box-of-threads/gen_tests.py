"""Regenerates tests.json deterministically from the Python reference solution, cross-checked
against a check of each rule on its own and a description put together from the leaves up."""
import json, random, string, importlib.util, pathlib

here = pathlib.Path(__file__).parent
spec = importlib.util.spec_from_file_location("solution", here / "solution.py")
mod = importlib.util.module_from_spec(spec); spec.loader.exec_module(mod)
UP = string.ascii_uppercase

def brute(s):
    parts = s.split(" ")
    if not all(len(p) == 3 and p[0] in UP and p[1] == ">" and p[2] in UP for p in parts): return "bad format"
    if any(parts.count(p) > 1 for p in parts): return "duplicate"
    if any(sum(p[0] == c for p in parts) > 2 for c in UP): return "too many"
    names = {c for p in parts for c in (p[0], p[2])}
    if sum(all(p[2] != c for p in parts) for c in names) >= 2: return "two tops"
    higher = {c: {p[0] for p in parts if p[2] == c} for c in names}
    for _ in names:
        higher = {c: h.union(*(higher[d] for d in h)) for c, h in higher.items()}
    if any(c in higher[c] or sum(p[2] == c for p in parts) > 1 for c in names): return "loop"
    done = {c: c for c in names}
    while parts:  # one piece whose threads below are all gone is finished in each round
        leaf = min(p[2] for p in parts if all(q[0] != p[2] for q in parts))
        thread = next(p for p in parts if p[2] == leaf)
        parts.remove(thread)
        if all(q[0] != thread[0] for q in parts):
            kids = sorted(c for c in names if thread[0] + ">" + c in s)
            done[thread[0]] += "[" + ",".join(done[c] for c in kids) + "]"
    return max(done.values(), key=len)


def check(s):
    assert len(s) <= 1000 and all(32 <= ord(c) <= 126 for c in s)
    got = mod.Solution().describe(s)
    assert got == brute(s), (s, got, brute(s))
    return got


def case(id, hidden, inputs, explanation=None):
    t = {"id": id, "hidden": hidden, "ctorArgs": [], "calls": [{"method": "describe", "args": [s]} for s in inputs], "expected": [check(s) for s in inputs]}
    if explanation: t["explanation"] = explanation
    return t


def tree(rng, n, deep=False):
    """Threads of a correct mobile with n pieces, in random order."""
    names, room, threads = rng.sample(UP, n), [], []
    for i, c in enumerate(names):
        if i:
            up = room[-1] if deep else rng.choice(room)
            threads.append(up + ">" + c); room.remove(up)
        room += [c, c]
    rng.shuffle(threads)
    return threads


def spoil(rng, threads):
    """One to three random faults."""
    threads = list(threads)
    for _ in range(rng.randint(1, 3)):
        kind = rng.randrange(4)
        if kind == 0: threads.insert(rng.randrange(len(threads) + 1), rng.choice(threads))
        elif kind == 1: threads.append(rng.choice(UP) + ">" + rng.choice(UP))
        elif kind == 2: threads[rng.randrange(len(threads))] = rng.choice(threads)[0] + ">" + rng.choice(UP)
        elif len(threads) > 1: threads.pop(rng.randrange(len(threads)))
    return " ".join(threads)


rng = random.Random(254)
for _ in range(6000):  # not kept: many small inputs, mostly with several errors at once
    check(" ".join(rng.choice("ABCDE") + ">" + rng.choice("ABCDE") for _ in range(rng.randint(1, 6))))
tests = [
    case("s1", False, ["K>B K>D B>A"], "B and D hang from K, and A hangs from B."),
    case("s2", False, ["A>C B>C"], "A and B both hang from nothing. C hangs from two pieces as well, but \"two tops\" comes before \"loop\" in the list."),
    case("s3", False, ["A>B A>C A>D A>B"], "Three pieces hang from A and one thread is listed twice. \"duplicate\" comes first in the list."),
    case("h-one-thread", True, ["Z>A"]),
    case("h-empty", True, [""]),
    case("h-spaces", True, [" ", "A>B ", " A>B", "A>B  B>C", "A>B B>C "]),
    case("h-characters", True, ["a>B", "A>b", "A<B", "A-B", "A>BC", "AB>C", "A>B,B>C", "A>BB>C", "A>", ">B", "A", "A>B B>", "A>B>C", "(A>B)", "A>B C>1", "[>B", "A>@"]),
    case("h-format-first", True, ["A>B A>B A>C A>D X>Y Y>X a", "A>A A>A ", "A>B A>B B>C;"]),
    case("h-duplicate-first", True, ["A>A A>A", "A>B C>D A>B", "A>B B>A B>A", "A>D A>C A>B A>C"]),
    case("h-too-many-first", True, ["A>B A>C A>D", "A>A A>B A>C", "X>Y A>B A>C A>D", "A>D B>D C>D B>A B>C"]),
    case("h-two-tops-first", True, ["A>B C>D", "A>B C>D E>F F>E", "A>C B>C C>D D>C", "M>N L>N"]),
    case("h-loop", True, ["A>A", "A>B B>A", "A>B B>C C>A", "A>B B>B", "A>B B>C C>B", "A>B C>D D>C", "A>B C>C", "A>B A>C B>D C>D", "A>B B>C A>C", "A>B C>D D>E E>C"]),
    case("h-order", True, ["M>Z M>A", "M>A M>Z", "B>A A>D A>C D>Z D>E", "Q>P P>O O>N N>M"]),
]
for i, n in enumerate((6, 12, 26)):
    good = [tree(rng, n) for _ in range(12)]
    tests.append(case(f"h-trees-{i}", True, [" ".join(t) for t in good]))
    tests.append(case(f"h-spoiled-{i}", True, [spoil(rng, t) for t in good + good]))
tests.append(case("h-chain", True, [" ".join(a + ">" + b for a, b in zip(UP, UP[1:])), " ".join(tree(rng, 26, True))]))
full = " ".join(a + ">" + b for a in UP for b in UP)
tests.append(case("h-long", True, [full[:999], full[:998], full[:1000], full[:995] + " A>A"]))
assert {e for t in tests for e in t["expected"]} >= {"bad format", "duplicate", "too many", "two tops", "loop"}
(here / "tests.json").write_text(json.dumps(tests, separators=(",", ":")) + "\n")
print(len(tests), "tests")
