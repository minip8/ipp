"""Regenerates tests.json deterministically from the Python reference solution, cross-checked
against trying every set of letters, and on longer signs against the longest common subsequence of
the sign and its reverse."""
import json, random, importlib.util, itertools, pathlib

here = pathlib.Path(__file__).parent
spec = importlib.util.spec_from_file_location("solution", here / "solution.py")
mod = importlib.util.module_from_spec(spec); spec.loader.exec_module(mod)


def every_set(sign):
    for off in range(len(sign)):
        for lit in itertools.combinations(sign, len(sign) - off):
            if lit == lit[::-1]: return off


def by_common_subsequence(sign):
    row = [0] * (len(sign) + 1)
    for a in sign:
        new = [0]
        for j, b in enumerate(reversed(sign)): new.append(row[j] + 1 if a == b else max(row[j + 1], new[j]))
        row = new
    return len(sign) - row[-1]


def case(id, hidden, sign, k, explanation=None):
    assert 1 <= len(sign) <= 1000 and 0 <= k <= len(sign) and sign.isascii() and sign.isalpha() and sign.islower(), id
    got = mod.Solution().lettersOff(sign, k)
    fewest = by_common_subsequence(sign)
    if len(sign) <= 12: assert fewest == every_set(sign), id
    assert got == (fewest if fewest <= k else -1), id
    t = {"id": id, "hidden": hidden, "ctorArgs": [], "calls": [{"method": "lettersOff", "args": [sign, k]}], "expected": [got]}
    if explanation: t["explanation"] = explanation
    return t


def rand(rng, n, letters):
    return "".join(rng.choice(letters) for _ in range(n))


def nearly(rng, n, extra, letters):
    """A palindrome of n letters with `extra` letters put in at random places."""
    half = rand(rng, n // 2, letters)
    sign = list(half + rand(rng, n % 2, letters) + half[::-1])
    for _ in range(extra): sign.insert(rng.randint(0, len(sign)), rng.choice(letters))
    return "".join(sign)


rng = random.Random(31)
tests = [
    case("s1", False, "tomato", 3, "With the first `t`, the `m` and the `a` off, both sides read `oto`. No two letters are enough."),
    case("s2", False, "teacake", 1, "Two letters would have to go, such as the `t` and the `k`, which leaves `eacae`. Only one may be off."),
    case("s3", False, "racecars", 8, "Without the last letter it reads `racecar`. That more letters may be off changes nothing."),
    case("h-one-letter", True, "q", 0),
    case("h-two-letters", True, "ab", 1),
    case("h-all-different", True, "abcdefghij", 10),
    case("h-just-too-many", True, "abcdefghij", 8),
    case("h-equal-counts", True, "ababab", 1),
    case("h-left-looks-good", True, "cabaabaca", 1),
    case("h-right-looks-good", True, "acabaabac", 1),
    case("h-both-look-good", True, "dcadbbdaddcd", 2),
    case("h-already-fine", True, "noon", 0),
    case("h-none-allowed", True, "abca", 0),
]
for i in range(400): case(f"check-{i}", True, rand(rng, n := rng.randint(1, 11), rng.choice(["ab", "abc", "abcdef"])), rng.randint(0, n))
tests.append(case("h-rand-0", True, rand(rng, 40, "abcd"), 40))
tests.append(case("h-rand-1", True, rand(rng, 200, "ab"), 100))
tests.append(case("h-nearly", True, nearly(rng, 300, 12, "abc"), 12))
tests.append(case("h-large-one-letter", True, "z" * 1000, 0))
tests.append(case("h-large-nearly", True, nearly(rng, 970, 30, "abcdefghijklmnopqrstuvwxyz"), 30))
tests.append(case("h-large", True, rand(rng, 1000, "abcdefghijklmnopqrstuvwxyz"), 1000))
large = rand(rng, 1000, "abc")
fewest = by_common_subsequence(large)
tests.append(case("h-large-at-limit", True, large, fewest))
tests.append(case("h-large-above-limit", True, large, fewest - 1))
assert [t["expected"][0] for t in tests[:3]] == [3, -1, 1]
(here / "tests.json").write_text(json.dumps(tests, separators=(",", ":")) + "\n")
print(len(tests), "tests", [t["expected"][0] for t in tests])
