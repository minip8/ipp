"""Regenerates tests.json deterministically.

There is no Python reference solution for this C++-only problem: expected values come from a
small model of the specified SmallVector<T, 4> semantics as seen through the harness
(harness.cpp): a new vector is inline with capacity 4, growth doubles the capacity (4 -> 8 -> 16
...) onto the heap, reserve(n) reallocates to exactly n when n > capacity, a copy is inline if it
fits and otherwise has capacity == size, moving a heap vector steals its block while moving an
inline one moves each element, a moved-from vector is empty and inline with capacity 4, and every
element operation is counted exactly. A slot is on the heap exactly when its capacity exceeds 4. After a copy assignment the target's capacity is
unspecified, so the model marks it unknown and the generator avoids anything that depends on it
(growth, capacity, reserve, heapBlocks) until the slot gets a known capacity again.
"""
import json, random, pathlib

here = pathlib.Path(__file__).parent
SLOTS = 4
MAX_CALLS = 2500
N = 4


class Model:
    def __init__(self):
        self.slots = {}  # slot -> [values, capacity or None]
        self.n_copies = 0
        self.n_moves = 0

    def _held(self, s):
        assert s in self.slots, f"slot {s} holds no Vector"
        return self.slots[s]

    def _grow_if_full(self, s):
        v = self._held(s)
        assert v[1] is not None, "growth on a slot with unknown capacity"
        if len(v[0]) == v[1]:
            self.n_moves += len(v[0])
            v[1] = 2 * v[1]

    def create(self, s):
        self.slots[s] = [[], N]

    def pushCopy(self, s, x):
        self._grow_if_full(s)
        self.n_copies += 1
        self.slots[s][0].append(x)

    def pushMove(self, s, x):
        self._grow_if_full(s)
        self.n_moves += 1
        self.slots[s][0].append(x)

    def emplace(self, s, x):
        self._grow_if_full(s)
        self.slots[s][0].append(x)
        return x

    def pushOwn(self, s, i):
        x = self._held(s)[0][i]
        self._grow_if_full(s)
        self.n_copies += 1
        self.slots[s][0].append(x)

    def pop(self, s):
        self._held(s)[0].pop()

    def get(self, s, i):
        vals = self._held(s)[0]
        assert 0 <= i < len(vals)
        return vals[i]

    def at(self, s, i):
        vals = self._held(s)[0]
        return vals[i] if 0 <= i < len(vals) else -1

    def size(self, s):
        return len(self._held(s)[0])

    def capacity(self, s):
        c = self._held(s)[1]
        assert c is not None
        return c

    def isInline(self, s):
        c = self._held(s)[1]
        assert c is not None
        return c == N

    def reserve(self, s, n):
        v = self._held(s)
        assert v[1] is not None
        if n > v[1]:
            self.n_moves += len(v[0])
            v[1] = n

    def clear(self, s):
        self._held(s)[0].clear()

    def contents(self, s):
        return list(self._held(s)[0])

    def copyConstruct(self, a, b):
        assert a != b
        vals = list(self._held(a)[0])
        self.n_copies += len(vals)
        self.slots[b] = [vals, N if len(vals) <= N else len(vals)]

    def copyAssign(self, a, b):
        va, vb = self._held(a), self._held(b)
        if a == b:
            return
        self.n_copies += len(va[0])
        self.slots[b] = [list(va[0]), None]

    def _steal(self, a, b):
        v = self._held(a)
        assert v[1] is not None, "moving from a slot with unknown capacity"
        if v[1] == N:  # inline: each element is moved, then the source's are destroyed
            self.n_moves += len(v[0])
        self.slots[b] = [v[0], v[1]]
        self.slots[a] = [[], N]

    def moveConstruct(self, a, b):
        assert a != b
        self._steal(a, b)

    def moveAssign(self, a, b):
        self._held(a), self._held(b)
        if a == b:
            return
        self._steal(a, b)

    def destroy(self, s):
        self._held(s)
        del self.slots[s]

    def destroyAll(self):
        self.slots.clear()

    def alive(self):
        return sum(len(v[0]) for v in self.slots.values())

    def copies(self):
        return self.n_copies

    def moves(self):
        return self.n_moves

    def heapBlocks(self):
        assert all(v[1] is not None for v in self.slots.values())
        return sum(1 for v in self.slots.values() if v[1] > N)

    def errors(self):
        return []


def case(id, hidden, ops, explanation=None, check_end=True):
    ops = list(ops)
    if check_end:
        ops += [("destroyAll", []), ("alive", []), ("heapBlocks", []), ("errors", [])]
    assert len(ops) <= MAX_CALLS, (id, len(ops))
    m = Model()
    expected = [getattr(m, name)(*args) for name, args in ops]
    t = {"id": id, "hidden": hidden, "ctorArgs": [],
         "calls": [{"method": n, "args": a} for n, a in ops], "expected": expected}
    if explanation:
        t["explanation"] = explanation
    return t


def op(name, *args):
    return (name, list(args))


def random_ops(rng, n, max_len=40):
    m = Model()
    ops = []
    for s in range(SLOTS):
        ops.append(op("create", s))
        m.create(s)
    for _ in range(n):
        known = [s for s in m.slots if m.slots[s][1] is not None]
        nonempty = [s for s in m.slots if m.slots[s][0]]
        held = sorted(m.slots)
        choices = ["size", "contents", "alive", "copies", "moves"]
        if known:
            choices += ["isInline"]
        small_known = [s for s in known if len(m.slots[s][0]) < max_len]
        if small_known:
            choices += ["pushCopy", "pushMove", "emplace"] * 3 + ["reserve", "capacity"]
        if [s for s in nonempty if s in small_known]:
            choices += ["pushOwn"]
        if nonempty:
            choices += ["pop", "pop", "get", "at"]
        if len(held) >= 1:
            choices += ["copyConstruct", "copyAssign", "clear", "create"]
        if known:
            choices += ["moveConstruct", "moveAssign"]
        if all(v[1] is not None for v in m.slots.values()):
            choices += ["heapBlocks"]
        c = rng.choice(choices)
        x = rng.randint(0, 10**6)
        if c in ("pushCopy", "pushMove", "emplace"):
            o = op(c, rng.choice(small_known), x)
        elif c == "pushOwn":
            s = rng.choice([s for s in nonempty if s in small_known])
            o = op(c, s, rng.randrange(len(m.slots[s][0])))
        elif c == "reserve":
            s = rng.choice(small_known)
            o = op(c, s, rng.randint(0, max_len))
        elif c in ("capacity", "isInline"):
            o = op(c, rng.choice(known))
        elif c == "pop":
            o = op(c, rng.choice(nonempty))
        elif c == "get":
            s = rng.choice(nonempty)
            o = op(c, s, rng.randrange(len(m.slots[s][0])))
        elif c == "at":
            s = rng.choice(held)
            o = op(c, s, rng.randint(-2, len(m.slots[s][0]) + 2))
        elif c in ("copyConstruct", "moveConstruct"):
            a = rng.choice(held if c == "copyConstruct" else known)
            o = op(c, a, rng.choice([s for s in range(SLOTS) if s != a]))
        elif c in ("copyAssign", "moveAssign"):
            a, b = rng.choice(held if c == "copyAssign" else known), rng.choice(held)
            if c == "copyAssign" and a == b:
                continue  # self copy-assignment may or may not count copies; tested separately
            o = op(c, a, b)
        elif c in ("clear", "size", "contents", "create"):
            o = op(c, rng.choice(held) if c != "create" else rng.randrange(SLOTS))
        else:
            o = op(c)
        getattr(m, o[0])(*o[1])
        ops.append(o)
    return ops


P = lambda s, x: op("pushCopy", s, x)
M = lambda s, x: op("pushMove", s, x)
E = lambda s, x: op("emplace", s, x)

tests = [
    case("s1-spill", False, [
        op("create", 0), op("capacity", 0), op("isInline", 0), M(0, 10), M(0, 11), M(0, 12), M(0, 13),
        op("heapBlocks"), op("isInline", 0), M(0, 14), op("capacity", 0), op("isInline", 0),
        op("heapBlocks"), op("moves"), op("copies"), op("contents", 0),
    ], "The first 4 elements stay inline with no allocation. The 5th doubles the capacity to 8 on the "
       "heap, moving the 4 existing elements: 5 + 4 = 9 moves, no copies."),
    case("s2-move-inline-and-heap", False, [
        op("create", 0), E(0, 1), E(0, 2), op("moveConstruct", 0, 1), op("moves"), op("contents", 1),
        op("isInline", 1), op("size", 0), op("isInline", 0), op("alive"),
        op("create", 2), op("reserve", 2, 10), E(2, 7), op("moveConstruct", 2, 3), op("moves"),
        op("capacity", 3), op("isInline", 3), op("capacity", 2), op("heapBlocks"),
    ], "Moving an inline vector moves each element (2 moves). Moving a heap vector steals the block: "
       "no element moves, and the source is left empty and inline with capacity 4."),
    case("s3-copy", False, [
        op("create", 0), E(0, 1), E(0, 2), E(0, 3), op("copyConstruct", 0, 1), op("capacity", 1),
        op("isInline", 1), E(0, 4), E(0, 5), E(0, 6), op("copyConstruct", 0, 2), op("capacity", 2),
        op("isInline", 2), op("copies"), op("heapBlocks"),
    ], "A copy that fits stays inline (capacity 4); a copy of 6 elements gets a heap block of exactly 6."),

    case("h-empty", True, [
        op("create", 0), op("size", 0), op("capacity", 0), op("heapBlocks"), op("contents", 0),
        op("at", 0, 0), op("clear", 0), op("reserve", 0, 4), op("capacity", 0), op("isInline", 0),
        op("heapBlocks"), op("copyConstruct", 0, 1), op("capacity", 1), op("heapBlocks"),
        op("moveConstruct", 1, 2), op("moveAssign", 2, 0), op("size", 0), op("heapBlocks"),
    ], "An empty SmallVector allocates nothing; neither does copying or moving one."),
    case("h-no-default-construct", True, [
        op("create", 0), op("alive"), op("reserve", 0, 100), op("alive"), op("capacity", 0),
        op("heapBlocks"), op("isInline", 0), E(0, 1), op("alive"), op("size", 0),
    ], "Neither the inline buffer nor reserve may construct any element."),
    case("h-growth-sequence", True,
         [op("create", 0)] + [x for k in range(40) for x in (E(0, k), op("capacity", 0))] +
         [op("moves"), op("copies"), op("heapBlocks"), op("isInline", 0)]),
    case("h-growth-moves-not-copies", True,
         [op("create", 0)] + [P(0, k) for k in range(33)] + [op("copies"), op("moves"), op("alive")],
         "33 copy-pushes copy exactly 33 times; every relocation moves (4 + 8 + 16 + 32 = 60 moves)."),
    case("h-reserve", True, [
        op("create", 0), E(0, 1), E(0, 2), E(0, 3), op("reserve", 0, 4), op("capacity", 0),
        op("isInline", 0), op("moves"), op("reserve", 0, 5), op("capacity", 0), op("isInline", 0),
        op("moves"), op("reserve", 0, 3), op("capacity", 0), op("contents", 0), op("heapBlocks"),
        E(0, 4), E(0, 5), E(0, 6), op("capacity", 0), op("moves"), op("heapBlocks"),
    ], "reserve(n) reallocates to exactly n only when n > capacity, moving each element once."),
    case("h-clear-stays-on-heap", True, [
        op("create", 0)] + [E(0, k) for k in range(6)] + [op("clear", 0), op("alive"), op("size", 0),
        op("capacity", 0), op("isInline", 0), op("heapBlocks"), E(0, 6), op("contents", 0),
    ], "clear destroys every element but keeps the heap block: it does not move back inline."),
    case("h-pop-destroys", True, [
        op("create", 0), E(0, 1), E(0, 2), E(0, 3), op("pop", 0), op("alive"), op("pop", 0),
        op("pop", 0), op("alive"), op("capacity", 0), E(0, 4), op("contents", 0), op("alive"),
    ]),
    case("h-destructor", True, [
        op("create", 0), E(0, 1), E(0, 2), E(0, 3), op("create", 1)] + [E(1, k) for k in range(9)] + [
        op("alive"), op("heapBlocks"), op("destroy", 0), op("alive"), op("heapBlocks"), op("destroy", 1),
        op("alive"), op("heapBlocks"), op("errors"),
    ], "The destructor destroys each element once, inline or not, and frees a heap block.", check_end=False),
    case("h-at", True, [
        op("create", 0), op("at", 0, 0), E(0, 7), E(0, 8), op("at", 0, 0), op("at", 0, 1),
        op("at", 0, 2), op("at", 0, -1), op("at", 0, 1000000), op("get", 0, 1),
    ]),
    case("h-push-own-at-spill", True, [
        op("create", 0), E(0, 1), E(0, 2), E(0, 3), E(0, 4), op("pushOwn", 0, 0), op("pushOwn", 0, 3),
        op("contents", 0), op("capacity", 0), op("copies"), op("moves"), op("errors"),
    ], "push_back(v[i]) while full: the argument lives in the inline buffer the elements are leaving."),
    case("h-push-own-full-heap", True,
         [op("create", 0)] + [E(0, 100 + k) for k in range(8)] +
         [op("pushOwn", 0, 7), op("pushOwn", 0, 0), op("contents", 0), op("copies"), op("errors")]),
    case("h-emplace-forwards", True, [
        op("create", 0), E(0, 1), E(0, 2), E(0, 3), E(0, 4), E(0, 5), op("copies"), op("moves"), op("errors"),
    ], "emplace_back perfectly forwards its arguments into a single in-place construction."),
    case("h-copy-independent", True, [
        op("create", 0), M(0, 1), M(0, 2), M(0, 3), op("copyConstruct", 0, 1), M(1, 4), M(1, 5),
        op("contents", 1), op("contents", 0), op("isInline", 0), op("isInline", 1), op("heapBlocks"),
    ], "The copy is independent of the original."),
    case("h-copy-assign", True, [
        op("create", 0), E(0, 1), E(0, 2), E(0, 3), op("create", 1)] + [E(1, 10 + k) for k in range(7)] + [
        op("copyAssign", 0, 1), op("contents", 1), op("alive"), op("copies"), op("moves"),
        op("copyAssign", 1, 0), op("contents", 0), op("create", 2), op("copyAssign", 2, 1),
        op("size", 1), op("alive"), op("copies"),
    ], "Copy assignment copies each element of the source once and destroys what the target held."),
    case("h-copy-assign-grow", True, [
        op("create", 0)] + [E(0, k) for k in range(9)] + [op("create", 1), E(1, 50),
        op("copyAssign", 0, 1), op("contents", 1), op("copies"), op("moves"), op("alive"),
    ], "Assigning 9 elements to an inline vector must move it to the heap without moving anything."),
    case("h-self-copy-assign", True, [
        op("create", 0), E(0, 1), E(0, 2), E(0, 3), op("copyAssign", 0, 0), op("contents", 0),
        op("size", 0), op("alive"), op("errors"),
    ]),
    case("h-move-assign-inline", True, [
        op("create", 0), E(0, 1), E(0, 2), op("create", 1), E(1, 3), E(1, 4), E(1, 5),
        op("moveAssign", 0, 1), op("contents", 1), op("isInline", 1), op("size", 0), op("capacity", 0),
        op("alive"), op("moves"), op("copies"), op("heapBlocks"), E(0, 6), op("contents", 0),
    ], "Move assignment from an inline vector destroys the target's elements and moves each source element."),
    case("h-move-assign-heap-onto-heap", True, [
        op("create", 0)] + [E(0, k) for k in range(6)] + [op("create", 1)] + [E(1, 20 + k) for k in range(10)] + [
        op("heapBlocks"), op("moveAssign", 0, 1), op("heapBlocks"), op("contents", 1), op("capacity", 1),
        op("moves"), op("alive"), op("isInline", 0), op("capacity", 0),
    ], "The target frees its own heap block and takes the source's."),
    case("h-move-assign-inline-onto-heap", True, [
        op("create", 0), E(0, 1), op("create", 1)] + [E(1, 20 + k) for k in range(10)] + [
        op("moveAssign", 0, 1), op("heapBlocks"), op("capacity", 1), op("isInline", 1), op("contents", 1),
        op("moves"), op("alive"),
    ], "The target frees its heap block and goes back inline, receiving the source's element by move."),
    case("h-self-move-assign", True, [
        op("create", 0), E(0, 1), E(0, 2), E(0, 3), op("moveAssign", 0, 0), op("contents", 0),
        op("capacity", 0), op("alive"), op("create", 1)] + [E(1, k) for k in range(5)] + [
        op("moveAssign", 1, 1), op("contents", 1), op("capacity", 1), op("heapBlocks"),
    ], "v = std::move(v) must leave v unchanged, inline or not."),
    case("h-moved-from-reusable", True, [
        op("create", 0)] + [E(0, k) for k in range(5)] + [op("moveConstruct", 0, 1), E(0, 30), P(0, 31),
        op("contents", 0), op("capacity", 0), op("isInline", 0), op("contents", 1), op("moveAssign", 1, 0),
        op("contents", 0), op("contents", 1), M(1, 32), op("contents", 1), op("isInline", 1),
    ], "A moved-from SmallVector is empty, inline and fully usable."),
    case("h-large", True,
         [op("create", 0)] + [M(0, k) for k in range(1500)] +
         [op("size", 0), op("capacity", 0), op("moves"), op("copies"), op("get", 0, 0),
          op("get", 0, 777), op("get", 0, 1499), op("copyConstruct", 0, 1), op("copies"),
          op("heapBlocks")] + [op("pop", 1) for _ in range(500)] +
         [op("size", 1), op("capacity", 1), op("alive")]),
]
rng = random.Random(1979)
for k, n in enumerate([40, 60, 100, 150, 200, 300, 400]):
    tests.append(case(f"h-rand-{k}", True, random_ops(rng, n)))

(here / "tests.json").write_text(json.dumps(tests, separators=(",", ":")) + "\n")
print(len(tests), "tests")
