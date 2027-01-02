"""Regenerates tests.json deterministically. C++ only: the expected values come from a model with Python
values. blocksInUse is asked only when no song exists, because a repair may allocate as it likes."""
import copy, json, random, pathlib

here = pathlib.Path(__file__).parent


def sound(track):
    notes, drops = track
    return notes + [n - d for d in drops for n in notes]


class Script:
    def __init__(self):
        self.calls, self.expected, self.songs = [], [], []

    def do(self, method, *args, result=None):
        self.calls.append({"method": method, "args": copy.deepcopy(list(args))})
        self.expected.append(copy.deepcopy(result))
        return self

    def new(self):
        self.songs.append([])
        assert len(self.songs) <= 50
        return self.do("newSong", result=len(self.songs) - 1)

    def add(self, s, notes, drops=None):
        assert 1 <= len(notes) <= 50 and len(drops or []) <= 10 and len(self.songs[s]) < 100
        self.songs[s].append((list(notes), list(drops or [])))
        return self.do("addTrack", s, notes) if drops is None else self.do("addEcho", s, notes, drops)

    def play(self, s, i):
        return self.do("play", s, i, result=sound(self.songs[s][i]))

    def all(self, s):
        for i in range(len(self.songs[s])):
            self.play(s, i)
        return self.length(s)

    def length(self, s):
        return self.do("length", s, result=sum(len(sound(t)) for t in self.songs[s]))

    def set(self, s, i, k, note):
        self.songs[s][i][0][k] = note
        return self.do("setNote", s, i, k, note)

    def replace(self, s, i, f, j):
        self.songs[s][i] = copy.deepcopy(self.songs[f][j])
        return self.do("replace", s, i, f, j)

    def remove(self, s, i):
        del self.songs[s][i]
        return self.do("remove", s, i)

    def copy(self, s):
        self.songs.append(copy.deepcopy(self.songs[s]))
        assert len(self.songs) <= 50
        return self.do("copySong", s, result=len(self.songs) - 1)

    def assign(self, a, b):
        self.songs[a] = copy.deepcopy(self.songs[b])
        return self.do("assignSong", a, b)

    def echo(self, na, da, nb, db):
        return self.do("assignEcho", na, da, nb, db, result=[sound((nb, db)), sound(([0] + nb[1:], db))])

    def itself(self, notes):
        return self.do("assignTrackToItself", notes, result=notes)

    def delete(self, s):
        self.songs[s] = None
        return self.do("deleteSong", s)

    def end(self):
        for s, song in enumerate(self.songs):
            if song is not None:
                self.delete(s)
        return self.do("blocksInUse", result=0).do("badDeletes", result=0)


def case(id, s, explanation=None):
    assert len(s.calls) <= 1000, id
    t = {"id": id, "hidden": explanation is None, "ctorArgs": [], "calls": s.calls, "expected": s.expected}
    if explanation:
        t["explanation"] = explanation
    return t


def notes(rng, n):
    return [rng.randint(30, 99) for _ in range(n)]


def rand(seed, ops):
    rng, s = random.Random(seed), Script().new().new()
    for _ in range(ops):
        alive = [i for i, x in enumerate(s.songs) if x is not None]
        a, b = rng.choice(alive), rng.choice(alive)
        A, B, r = s.songs[a], s.songs[b], rng.random()
        if r < 0.3 or not A:
            s.add(a, notes(rng, rng.randint(1, 5)), rng.choice([None, notes(rng, rng.randint(0, 3))]))
        elif r < 0.5: s.play(a, rng.randrange(len(A)))
        elif r < 0.6: i = rng.randrange(len(A)); s.set(a, i, rng.randrange(len(A[i][0])), rng.randint(1, 20))
        elif r < 0.72 and B: s.replace(a, rng.randrange(len(A)), b, rng.randrange(len(B)))
        elif r < 0.82: s.remove(a, rng.randrange(len(A)))
        elif r < 0.88 and len(s.songs) < 50: s.copy(a)
        elif r < 0.95: s.assign(a, b)
        elif len(alive) > 2: s.delete(a)
        else: s.length(a)
    for i, x in enumerate(s.songs):
        if x is not None: s.all(i)
    return s.end()


S = Script
tests = [
    case("s1", S().new().add(0, [60, 64], [12, 24]).play(0, 0).length(0).end(),
         "The song has an echo track: the two notes, then both lowered by 12, then both lowered by 24. Nothing is left when the song is gone."),
    case("s2", S().new().add(0, [50, 52]).add(0, [70]).copy(0).set(1, 0, 1, 99).all(0).all(1).end(),
         "Song 1 is a copy of song 0. Changing a note of the copy leaves the first song as it was, and each block is freed once."),
    case("s3", S().new().add(0, [40]).add(0, [41, 42]).add(0, [43]).remove(0, 1).all(0).end(),
         "After the middle track is removed, the last one has its place. The removed track must be freed too."),
    case("h-track-itself", S().itself([61, 62, 63]).itself([5]).end()),
    case("h-assign-echo", S().echo([1, 2], [3], [10, 20, 30], [1, 5]).echo([7], [], [8], [2]).echo([7, 8], [2, 3], [9], []).end()),
    case("h-many-echoes", S().new().add(0, [60], [1]).add(0, [61], []).add(0, [62, 63], [2, 3, 4]).add(0, [64]).add(0, [65], [9]).all(0).end()),
    case("h-replace-itself", S().new().add(0, [60, 61]).add(0, [70, 71], [5]).replace(0, 0, 0, 0).all(0).replace(0, 1, 0, 1).all(0).end()),
    case("h-replace", S().new().new().add(0, [60]).add(0, [61], [1]).add(1, [80, 81], [7]).replace(0, 0, 1, 0).replace(0, 1, 0, 0).set(0, 0, 0, 1).all(0).all(1).replace(1, 0, 0, 1).all(1).end()),
    case("h-remove-all", S().new().add(0, [1], [1]).add(0, [2]).add(0, [3], [1, 2]).remove(0, 2).remove(0, 0).all(0).remove(0, 0).length(0).add(0, [4]).all(0).end()),
    case("h-copy-then-delete-first", S().new().add(0, [1, 2], [1]).add(0, [3]).add(0, [4]).copy(0).delete(0).all(1).add(1, [5], [2]).all(1).end()),
    case("h-copy-of-empty", S().new().copy(0).add(1, [9]).length(0).all(1).copy(1).assign(1, 0).length(1).all(2).end()),
    case("h-assign-songs", S().new().new().add(0, [1, 2], [1]).add(0, [3]).add(1, [7]).assign(1, 0).set(1, 0, 0, 50).all(0).all(1).assign(0, 0).all(0).assign(0, 1).all(0).end()),
    case("h-random-1", rand(1, 60)),
    case("h-random-2", rand(2, 200)),
    case("h-random-3", rand(3, 400)),
    case("h-random-4", rand(4, 500)),
]
(here / "tests.json").write_text(json.dumps(tests, separators=(",", ":")) + "\n")
print(len(tests), "tests")
