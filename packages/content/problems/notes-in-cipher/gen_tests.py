"""Regenerates tests.json deterministically from the Python reference solution, cross-checked
against the rows each page was written from and, for shallow pages, a recursive reader."""
import json, random, string, importlib.util, pathlib

here = pathlib.Path(__file__).parent
spec = importlib.util.spec_from_file_location("solution", here / "solution.py")
mod = importlib.util.module_from_spec(spec); spec.loader.exec_module(mod)
AZ = string.ascii_lowercase


def write(key, rows):
    """The page for rows [parent, text], which must be in page order."""
    out, open_notes = [], []
    for i, (parent, text) in enumerate(rows):
        while open_notes and open_notes[-1] != parent:
            out.append("]"); open_notes.pop()
        assert open_notes or i == 0
        out.append("[")
        for c in text:
            out.append(c if c == " " else key[AZ.index(c)] if c in AZ else key[AZ.index(c.lower())].upper())
        open_notes.append(i)
    return "".join(out) + "]" * len(open_notes)


def brute(key, page):
    rows = []
    def read(at, parent):  # page[at] is "["; returns the position after the matching "]"
        end = at + 1
        while page[end] not in "[]": end += 1
        text = "".join(AZ[key.index(c)] if c in key else AZ[key.index(c.lower())].upper() if c != " " else c for c in page[at + 1:end])
        me = len(rows); rows.append(f"{parent}:{text}")
        while page[end] == "[": end = read(end, me)
        return end + 1
    assert read(0, -1) == len(page)
    return rows


def case(id, hidden, key, rows, explanation=None):
    page = write(key, rows)
    assert sorted(key) == list(AZ) and 2 <= len(page) <= 10**5
    deep = most = 0
    for c in page:
        assert c in "[] " or c in string.ascii_letters
        deep += (c == "[") - (c == "]"); most = max(most, deep)
    assert most <= 10**4
    got = mod.Solution().readNotes(key, page)
    assert got == [f"{p}:{t}" for p, t in rows], id
    if most <= 100: assert got == brute(key, page), id
    t = {"id": id, "hidden": hidden, "ctorArgs": [], "calls": [{"method": "readNotes", "args": [key, page]}], "expected": [got]}
    if explanation: t["explanation"] = explanation
    return t


def rand_key(rng):
    return "".join(rng.sample(AZ, 26))


def rand_rows(rng, n, longest, letters, up):
    """Each new note goes below the newest one or, with chance `up` per step, below one further out."""
    rows, path = [], []
    for i in range(n):
        while len(path) > 1 and rng.random() < up: path.pop()
        rows.append((path[-1] if path else -1, "".join(rng.choice(letters) for _ in range(rng.randint(0, longest)))))
        path.append(i)
    return rows


rng = random.Random(11)
shift = AZ[1:] + "a"
both = string.ascii_letters + "   "
tests = [
    case("s1", False, shift, [(-1, "Feeding"), (0, "in june"), (0, "in july"), (2, "less water")],
         "Notes 1 and 2 stand directly below note 0, and note 3 below note 2. The written G stands for F, f for e, and so on."),
    case("s2", False, "qwertyuiopasdfghjklzxcvbnm", [(-1, ""), (0, "soil"), (1, ""), (0, "seed")],
         "The key writes s as l, o as g, i as o and l as s, so lgos is soil. Notes 0 and 2 have an empty text and still count."),
    case("s3", False, "zyxwvutsrqponmlkjihgfedcba", [(-1, "Zoe and Abe")],
         "There is only the outermost note. Spaces stay, and capitals stay capitals."),
    case("h-empty", True, shift, [(-1, "")]),
    case("h-spaces", True, rand_key(rng), [(-1, "  "), (0, " a "), (1, " "), (0, "b  B")]),
    case("h-plain-key", True, AZ, [(-1, "abc"), (0, "xyz"), (1, "XYZ"), (2, "q")]),
    case("h-alphabet", True, rand_key(rng), [(-1, AZ), (0, AZ.upper()), (0, AZ[::-1])]),
    case("h-back-to-the-top", True, rand_key(rng), [(-1, "a"), (0, "b"), (1, "c"), (2, "d"), (0, "e"), (4, "f"), (0, "g")]),
    case("h-wide", True, rand_key(rng), [(-1, "root")] + [(0, both[i % 52]) for i in range(1500)]),
]
for i, (n, longest, up) in enumerate([(8, 4, .5), (40, 6, .5), (200, 10, .6), (400, 3, .45)]):
    tests.append(case(f"h-rand-{i}", True, rand_key(rng), rand_rows(rng, n, longest, both, up)))
tests.append(case("h-deep", True, rand_key(rng), [(i - 1, AZ[i % 26]) for i in range(6000)]))
tests.append(case("h-long-text", True, rand_key(rng), [(-1, "".join(rng.choice(both) for _ in range(20000)))]))
(here / "tests.json").write_text(json.dumps(tests, separators=(",", ":")) + "\n")
print(len(tests), "tests")
