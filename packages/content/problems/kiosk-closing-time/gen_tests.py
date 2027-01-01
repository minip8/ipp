"""Regenerates tests.json deterministically from the Python reference solution, cross-checked
against looking back from every `shut` and computing every regret from its definition."""
import json, random, importlib.util, pathlib

here = pathlib.Path(__file__).parent
spec = importlib.util.spec_from_file_location("solution", here / "solution.py")
mod = importlib.util.module_from_spec(spec); spec.loader.exec_module(mod)


def brute(lines):
    words = " ".join(lines).split()
    out = []
    for end, word in enumerate(words):
        if word != "shut": continue
        start = end - 1
        while start >= 0 and words[start] in ("busy", "quiet"): start -= 1
        if start < 0 or words[start] != "open": continue
        rec = words[start + 1:end]
        out.append(min(range(len(rec) + 1), key=lambda h: (rec[:h].count("quiet") + rec[h:].count("busy"), h)))
    return out


def case(id, hidden, lines, explanation=None):
    got = mod.Solution().closingTimes(list(lines))
    if sum(map(len, lines)) <= 20000: assert got == brute(lines), id
    assert sum(map(len, lines)) <= 10**5 and len(lines) <= 2 * 10**4, id
    t = {"id": id, "hidden": hidden, "ctorArgs": [], "calls": [{"method": "closingTimes", "args": [lines]}], "expected": [got]}
    if explanation: t["explanation"] = explanation
    return t


def layout(rng, words, longest):
    lines, at = [], 0
    while at < len(words):
        k = rng.randint(0 if longest < 50 else 1, longest)
        lines.append(" " * rng.choice([0, 0, 0, 2]) + "".join(w + " " * rng.choice([1, 1, 1, 3]) for w in words[at:at + k])[:None if rng.random() < 0.2 else -1])
        at += k
    return lines


def rand(rng, n, hour, longest):
    """n words, of which a share of `hour` are hours."""
    words = []
    for _ in range(n):
        if rng.random() < hour: words.append(rng.choice(["busy", "quiet"]))
        else: words.append(rng.choice(["open"] * 4 + ["shut"] * 4 + ["reboot", "opened", "busy-2", "7"]))
    return layout(rng, words, longest)


def hours(rng, n, busy):
    return [("busy" if rng.random() < busy else "quiet") for _ in range(n)]


rng = random.Random(5)
long_day = hours(rng, 6500, 0.53) + hours(rng, 6500, 0.47)
tests = [
    case("s1", False, ["quiet shut open busy busy", "quiet busy shut busy", "open busy open quiet quiet shut", "open busy reboot busy shut"],
         "The record busy busy quiet busy has regrets 3, 2, 1, 2, 1, and quiet quiet has 0, 1, 2. The record with reboot in it is lost."),
    case("s2", False, ["open quiet busy busy", "", "busy", "shut open shut"], "Staying open for all four hours has regret 1, for the quiet hour. The second record has no hours."),
    case("s3", False, ["open busy quiet", "shut shut open busy"], "Closing after one hour has regret 0. The second shut completes nothing, and the last record never ends."),
    case("h-empty", True, []),
    case("h-blank", True, ["", "   ", ""]),
    case("h-no-open", True, ["busy busy shut", "quiet shut"]),
    case("h-ties", True, ["open busy quiet busy quiet busy shut", "open quiet busy quiet busy shut", "open quiet busy busy quiet quiet busy busy shut"]),
    case("h-nested", True, ["open busy open busy busy open quiet busy busy shut busy shut shut"]),
    case("h-look-alikes", True, ["open busy opens shut", "open busy shut-1 busy shut", "open busy-busy shut", "open quiet quietly shut", "open busy shut"]),
    case("h-lost-then-open", True, ["open busy error busy open busy busy shut busy shut"]),
    case("h-one-word-lines", True, ["open", "busy", "", "busy", "quiet", "shut", "  open", "quiet  ", "shut"]),
]
for i, a in enumerate([(30, 0.5, 4), (120, 0.6, 6), (400, 0.75, 10), (1500, 0.85, 3)]):
    tests.append(case(f"h-rand-{i}", True, rand(rng, *a)))
tests.append(case("h-many-records", True, layout(rng, [w for _ in range(1200) for w in ["open", *hours(rng, rng.randint(0, 9), 0.55), "shut"]], 12)))
tests.append(case("h-one-long", True, layout(rng, ["open", *long_day, "shut"], 400)))
(here / "tests.json").write_text(json.dumps(tests, separators=(",", ":")) + "\n")
print(len(tests), "tests", [t["expected"][0][:12] for t in tests])
