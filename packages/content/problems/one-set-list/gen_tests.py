"""Regenerates tests.json deterministically from the Python reference solution, cross-checked
against trying every order of the songs."""
import itertools, json, random, importlib.util, pathlib

here = pathlib.Path(__file__).parent
spec = importlib.util.spec_from_file_location("solution", here / "solution.py")
mod = importlib.util.module_from_spec(spec); spec.loader.exec_module(mod)

def brute(wishes):
    for order in itertools.permutations(sorted({s for w in wishes for s in w})):  # alphabetical
        if all([s for s in order if s in w] == w for w in wishes): return list(order)
    return []


def case(id, hidden, wishes, explanation=None):
    got = mod.Solution().setList([list(w) for w in wishes])
    if len({s for w in wishes for s in w}) <= 8: assert got == brute(wishes), id
    t = {"id": id, "hidden": hidden, "ctorArgs": [], "calls": [{"method": "setList", "args": [wishes]}], "expected": [got]}
    if explanation: t["explanation"] = explanation
    return t


def names(rng, n, longest, letters="abcdefghijklmnopqrstuvwxyz"):
    return sorted({"".join(rng.choice(letters) for _ in range(rng.randint(1, longest))) for _ in range(n)})


def rand(rng, songs, members, most, agree=True):
    order = rng.sample(songs, len(songs))
    wishes = []
    for _ in range(members):
        picks = rng.sample(range(len(order)), rng.randint(1, min(most, len(order))))
        wishes.append([order[i] for i in (sorted(picks) if agree else picks)])
    return wishes


rng = random.Random(142)
for _ in range(400):  # not written out
    case("check", True, rand(rng, names(rng, 6, 2, "ab"), rng.randint(1, 4), 4, rng.random() < 0.7))

tests = [
    case("s1", False, [["ember", "lanterns", "quiet"], ["lanterns", "arcade"], ["ember", "arcade", "quiet"]],
         "ember has to open and quiet has to close. The second member wants lanterns before arcade."),
    case("s2", False, [["moon", "tide"], ["sunday"], ["sun", "drift"]],
         "moon is the smallest title that can open, since drift has to wait for sun. Of sun, sunday and tide, sun is the smallest, and then drift may follow at once."),
    case("s3", False, [["north", "gold"], ["gold", "violet"], ["violet", "north"]],
         "Each pair of members could be satisfied, but not all three: north, gold, violet and north again would each have to come before the next."),
    case("h-one-song", True, [["solo"]]),
    case("h-one-list", True, [["zeta", "yarn", "xylo", "wren"]]),
    case("h-levels", True, [["a", "b"], ["c"], ["b", "ba"], ["d", "aa"]]),
    case("h-same-pairs", True, [["q", "p", "o"], ["q", "p"], ["q", "p", "o"], ["p", "o"], ["a"]]),
    case("h-two-disagree", True, [["a", "x", "y"], ["b", "y", "x"], ["c"]]),
    case("h-late-conflict", True, [["a", "b", "c", "d", "e"], ["e", "f", "d"], ["a", "c"]]),
]
for i, (n, longest, members, most, agree) in enumerate([(7, 2, 3, 4, True), (8, 1, 4, 5, True), (60, 3, 20, 8, True), (300, 4, 60, 12, True), (200, 5, 40, 6, False)]):
    tests.append(case(f"h-rand-{i}", True, rand(rng, names(rng, n, longest), members, most, agree)))

songs = names(rng, 5200, 8)[:4950]
rng.shuffle(songs)
tests.append(case("h-large-apart", True, [songs[i:i + 50] for i in range(0, 4950, 50)] + [[songs[50 * i] for i in range(50)]]))
tests.append(case("h-large-shared", True, rand(rng, names(rng, 1500, 7), 100, 50)))
chain = names(rng, 2000, 7)[:1400]
rng.shuffle(chain)
tests.append(case("h-large-cycle", True, [chain[i:i + 50] for i in range(0, 1400, 49)] + [[chain[-1], chain[0]]]))
(here / "tests.json").write_text(json.dumps(tests, separators=(",", ":")) + "\n")
print(len(tests), "tests")
