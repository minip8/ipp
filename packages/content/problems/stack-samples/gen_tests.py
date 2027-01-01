"""Regenerates tests.json deterministically from the Python reference solution, cross-checked
against a version that gives every call a number and compares whole beginnings of the stacks."""
import json, random, importlib.util, pathlib

here = pathlib.Path(__file__).parent
spec = importlib.util.spec_from_file_location("solution", here / "solution.py")
mod = importlib.util.module_from_spec(spec); spec.loader.exec_module(mod)

def brute(samples):
    """A call is (begin sample, depth). Sort its begin and end events by where they belong."""
    events, n = [], len(samples)
    for i, sample in enumerate(samples):
        for d, name in enumerate(sample):
            if i and samples[i - 1][:d + 1] == sample[:d + 1]: continue
            events.append((i, 1, d, "> " + name))
            end = next((j for j in range(i + 1, n) if samples[j][:d + 1] != sample[:d + 1]), None)
            if end is not None: events.append((end, 0, -d, "< " + name))
    return [e[3] for e in sorted(events)]


def case(id, hidden, samples, explanation=None):
    got = mod.Solution().callEvents([list(s) for s in samples])
    if sum(map(len, samples)) <= 3000: assert got == brute(samples), id
    t = {"id": id, "hidden": hidden, "ctorArgs": [], "calls": [{"method": "callEvents", "args": [samples]}], "expected": [got]}
    if explanation: t["explanation"] = explanation
    return t


def rand(rng, n, names, deepest, keep):
    stack, out = [], []
    for _ in range(n):
        if rng.random() > keep: stack = stack[:rng.randint(0, len(stack))]
        room = deepest - len(stack)
        stack = stack + rng.choices(names, k=rng.randint(0, min(room, 1 + deepest // 4)))
        out.append(stack)
    return out


rng = random.Random(41)
for _ in range(2000):
    s = [rng.choices("ab", k=rng.randint(0, 4)) for _ in range(rng.randint(1, 5))]
    assert mod.Solution().callEvents(s) == brute(s), s

tests = [
    case("s1", False, [["main", "load", "read"], ["main", "load", "parse"], ["main", "draw", "parse"]],
         "First read is replaced by parse. Then load ends together with the parse inside it, and draw begins with a parse of its own."),
    case("s2", False, [["walk", "walk"], ["walk", "walk", "walk"], ["walk"]],
         "The function calls itself. The second sample has one more call, and in the third the two inner calls have ended. The outermost one is still running at the end."),
    case("s3", False, [[], ["tick"], [], ["tick"], ["tick"]],
         "The empty sample in the middle shows that the first tick ended, so the next one is a new call. The last two samples show the same call."),
    case("h-empty", True, [[]]),
    case("h-all-empty", True, [[], [], []]),
    case("h-one-sample", True, [["a", "b", "a", "b"]]),
    case("h-ends-empty", True, [["a", "b", "c"], []]),
    case("h-unchanged", True, [["a", "b"]] * 20),
    case("h-outermost-changes", True, [["a", "x", "y", "z"], ["b", "x", "y", "z"]]),
    case("h-middle-changes", True, [["a", "b", "c", "d", "e"], ["a", "b", "X", "d", "e"], ["a", "b", "c", "d", "e"]]),
    case("h-swapped", True, [["a", "b"], ["b", "a"], ["a", "b"]]),
    case("h-similar-names", True, [["Run", "run"], ["run", "run"], ["run", "runner"], ["run", "run", "ner"]]),
    case("h-recursion", True, [["f"] * k for k in [3, 7, 1, 4, 4, 0, 2]]),
]
NAMES = ["a", "b", "go", "eval", "step", "readLine", "x"]
for i, a in enumerate([(6, "ab", 3, 0.3), (30, NAMES, 6, 0.4), (120, NAMES, 12, 0.5), (300, "ab", 9, 0.2)]):
    tests.append(case(f"h-rand-{i}", True, rand(rng, *a)))
tests.append(case("h-many-samples", True, rand(rng, 1000, "abc", 8, 0.3)))
deep = rng.choices("abcd", k=990)
tests.append(case("h-deep", True, [deep[:rng.randint(900, 990)] + rng.choices("abcd", k=rng.randint(0, 10)) for _ in range(18)]))
(here / "tests.json").write_text(json.dumps(tests, separators=(",", ":")) + "\n")
print(len(tests), "tests")
