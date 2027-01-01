"""Regenerates tests.json deterministically from the Python reference solution, cross-checked
against a model that remembers the place and the vectors of every single token."""
import itertools, json, random, importlib.util, pathlib

here = pathlib.Path(__file__).parent
spec = importlib.util.spec_from_file_location("solution", here / "solution.py")
mod = importlib.util.module_from_spec(spec); spec.loader.exec_module(mod)

class Model:
    def __init__(self, pages, size, width):
        self.size, self.stamp = size, pages
        self.since = {p: p for p in range(pages)}  # free page -> when it became free
        self.tokens = {}  # chat -> [(page, offset, key, value)]

    def append(self, chat, key, value):
        mine = self.tokens.get(chat, [])
        if mine and mine[-1][1] + 1 < self.size:
            page, offset = mine[-1][0], mine[-1][1] + 1
        elif self.since:
            page, offset = min(self.since, key=self.since.get), 0
            del self.since[page]
        else:
            return False
        self.tokens[chat] = mine + [(page, offset, key, value)]
        return True

    def spans(self, chat, begin, end):
        runs = [list(g) for _, g in itertools.groupby(self.tokens.get(chat, [])[begin:end], key=lambda t: t[0])]
        return [[r[0][0], r[0][1], len(r)] for r in runs]

    def read(self, chat, begin, end):
        part = self.tokens.get(chat, [])[begin:end]
        return [[x for t in part for x in t[i]] for i in (2, 3)]

    def release(self, chat):
        pages = list(dict.fromkeys(t[0] for t in self.tokens.pop(chat, [])))
        for p in pages:
            self.since[p] = self.stamp
            self.stamp += 1
        return len(pages)


def case(id, hidden, setup, calls, explanation=None):
    pages, size, width = setup
    assert pages >= 1 and size >= 1 and 1 <= width <= 64 and pages * size * width <= 10**6 and len(calls) <= 2 * 10**4
    o, model, got, taken, given = mod.TokenStore(*setup), Model(*setup), [], 0, 0
    for name, *args in calls:
        assert 0 <= args[0] <= 10**9
        if name == "append":
            assert all(len(v) == width and all(abs(x) <= 10**9 for x in v) for v in args[1:])
            taken += 2 * width
        elif name != "release":
            assert 0 <= args[1] <= args[2] <= len(model.tokens.get(args[0], []))
        got.append(getattr(o, name)(*args))
        assert got[-1] == getattr(model, name)(*args), (id, name, args)
        if isinstance(got[-1], list): given += sum(map(len, got[-1]))  # numbers, not entries
    assert taken <= 2 * 10**5 and given <= 2 * 10**5
    t = {"id": id, "hidden": hidden, "ctorArgs": list(setup), "calls": [{"method": name, "args": args} for name, *args in calls], "expected": got}
    if explanation: t["explanation"] = explanation
    return t


def rand(rng, setup, n, chats, top, ends, longest):
    """`ends` is the chance that a call releases a chat, `longest` the longest range read."""
    model, calls = Model(*setup), []
    vec = lambda: [rng.randint(-top, top) for _ in range(setup[2])]
    for _ in range(n):
        chat, r = rng.choice(chats), rng.random()
        if r < ends: call = ("release", chat)
        elif r < ends + 0.25:
            have = len(model.tokens.get(chat, []))
            begin = rng.randint(0, have)
            call = (rng.choice(["spans", "read"]), chat, begin, rng.randint(begin, min(have, begin + longest)))
        else: call = ("append", chat, vec(), vec())
        getattr(model, call[0])(*call[1:])
        calls.append(call)
    return setup, calls


def fill(chat, n, start=0):
    return [("append", chat, [start + 2 * i], [start + 2 * i + 1]) for i in range(n)]


rng = random.Random(64)
tests = [
    case("s1", False, (3, 2, 1), [("append", 5, [10], [11]), ("append", 8, [20], [21]), ("append", 5, [12], [13]), ("append", 5, [14], [15]), ("append", 8, [22], [23]),
                                  ("append", 8, [24], [25]), ("append", 5, [16], [17]), ("spans", 5, 1, 4), ("read", 5, 1, 4), ("release", 5), ("append", 8, [24], [25]), ("spans", 8, 0, 3)],
         "Chat 5 has pages 0 and 2, chat 8 has page 1. Chat 8 cannot grow until chat 5 ends. Then the free pages are 0 and 2, in this order, and chat 8 takes page 0."),
    case("s2", False, (2, 4, 3), [("append", 1, [1, 2, 3], [-1, -2, -3]), ("append", 1, [4, 5, 6], [-4, -5, -6]), ("read", 1, 0, 2), ("read", 1, 1, 2), ("read", 1, 1, 1), ("spans", 1, 2, 2), ("spans", 1, 0, 2)],
         "Both tokens are on page 0. Each token has three numbers in its key and three in its value."),
    case("s3", False, (1, 1, 1), [("release", 7), ("spans", 7, 0, 0), ("append", 7, [1], [2]), ("append", 7, [3], [4]), ("append", 9, [5], [6]), ("release", 9), ("release", 7), ("append", 9, [5], [6]), ("read", 9, 0, 1)],
         "There is room for one token only. Chat 9 was refused, so it has no page to give back. It gets the page after chat 7 has ended."),
    case("h-page-only-when-needed", True, (2, 3, 1), fill(1, 3) + fill(2, 3, 50) + [("spans", 1, 0, 3), ("append", 1, [9], [9]), ("release", 2), ("append", 1, [8], [8]), ("read", 1, 0, 4), ("spans", 1, 3, 4)]),
    case("h-order-of-reuse", True, (5, 2, 1), fill(1, 1) + fill(2, 3, 20) + fill(1, 3, 40) + fill(3, 1, 60) + [("release", 1), ("release", 2), ("release", 3)] + fill(4, 10, 80) + [("spans", 4, 0, 10), ("read", 4, 3, 7)]),
    case("h-refused-many-times", True, (2, 2, 1), fill(1, 4) + fill(1, 3, 90) + fill(2, 2, 70) + [("spans", 1, 0, 4), ("release", 2), ("release", 1)] + fill(2, 3, 30) + [("read", 2, 0, 3), ("spans", 2, 0, 3)]),
    case("h-ranges", True, (4, 3, 1), fill(6, 11) + [(m, 6, b, e) for b in range(12) for e in range(b, 12) for m in ("spans", "read")]),
    case("h-start-again", True, (3, 2, 1), fill(1, 5) + [("release", 1), ("release", 1)] + fill(1, 1, 100) + [("spans", 1, 0, 1), ("read", 1, 0, 1)] + fill(2, 4, 200) + [("spans", 2, 0, 4), ("read", 2, 0, 4)]),
    case("h-big-numbers", True, (2, 2, 2), [("append", 10**9, [10**9, -10**9], [-10**9, 10**9]), ("append", 0, [0, 0], [1, -1]), ("read", 10**9, 0, 1), ("read", 0, 0, 1)]),
]
for i, (setup, n, chats, top, ends, longest) in enumerate([
        ((3, 2, 1), 60, 3, 9, 0.12, 9), ((6, 4, 2), 250, 4, 99, 0.05, 20), ((10, 1, 3), 250, 5, 99, 0.08, 9),
        ((8, 7, 1), 500, 12, 999, 0.06, 30), ((1, 50, 1), 120, 2, 99, 0.03, 50)]):
    tests.append(case(f"h-rand-{i}", True, *rand(rng, setup, n, rng.sample(range(100), chats), top, ends, longest)))
tests.append(case("h-wide", True, *rand(rng, (9, 8, 16), 200, [3, 4], 9, 0.01, 12)))
tests.append(case("h-large", True, *rand(rng, (40, 16, 1), 1600, rng.sample(range(10**9), 9), 99, 0.004, 40)))
(here / "tests.json").write_text(json.dumps(tests, separators=(",", ":")) + "\n")
print(len(tests), "tests", [(t["id"], sum(v is False for v in t["expected"]), len(json.dumps(t))) for t in tests])
