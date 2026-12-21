"""Regenerates tests.json deterministically.

There is no Python reference solution for this C++-only problem: expected values come from a small
model of PoolHarness driving a correct pool (handles in allocation order, -1 when exhausted, the
rounded block size). errors() is always expected to be [].
"""
import json, random, pathlib

here = pathlib.Path(__file__).parent
ALIGN = 16


class Model:
    def __init__(self):
        self.calls, self.expected = [], []
        self.pool = None

    def _do(self, method, args, result):
        self.calls.append({"method": method, "args": args})
        self.expected.append(result)
        return result

    def create(self, size, count):
        assert 1 <= size <= 4096 and size * count <= 2**22
        self.pool = {"count": count, "live": set(), "next": 0}
        return self._do("create", [size, count], (size + ALIGN - 1) // ALIGN * ALIGN)

    def allocate(self):
        p = self.pool
        if len(p["live"]) == p["count"]:
            return self._do("allocate", [], -1)
        h = p["next"]; p["next"] += 1; p["live"].add(h)
        return self._do("allocate", [], h)

    def free(self, h):
        self.pool["live"].remove(h)
        self._do("free", [h], None)

    def free_null(self):
        self._do("freeNull", [], None)

    def available(self):
        p = self.pool
        return self._do("available", [], p["count"] - len(p["live"]))

    def destroy(self):
        self.pool = None
        self._do("destroy", [], None)

    def errors(self):
        self._do("errors", [], [])

    def live(self):
        return sorted(self.pool["live"])


def test(id, hidden, build, explanation=None):
    m = Model()
    build(m)
    assert len(m.calls) <= 20000, id
    t = {"id": id, "hidden": hidden, "ctorArgs": [], "calls": m.calls, "expected": m.expected}
    if explanation: t["explanation"] = explanation
    return t


def s1(m):
    m.create(24, 3); m.allocate(); m.allocate(); m.available(); m.free(0)
    m.allocate(); m.allocate(); m.allocate(); m.destroy(); m.errors()


def s2(m):
    m.create(8, 4)
    for _ in range(3): m.allocate()
    m.free(0); m.free(2); m.available()
    m.allocate(); m.allocate(); m.allocate(); m.allocate(); m.available(); m.errors()


def s3(m):
    for size in (1, 16, 17, 100):
        m.create(size, 2)
    m.free_null(); m.available(); m.allocate(); m.free_null(); m.available(); m.destroy(); m.errors()


def exhaust_refill(size, count, rounds):
    def build(m):
        m.create(size, count)
        for _ in range(rounds):
            hs = [m.allocate() for _ in range(count)]
            m.allocate(); m.available()
            for h in reversed(hs) if rounds % 2 else hs:
                m.free(h)
            m.available()
        m.destroy(); m.errors()
    return build


def random_ops(seed, size, count, ops):
    def build(m):
        rng = random.Random(seed)
        m.create(size, count)
        for _ in range(ops):
            live = m.live()
            r = rng.random()
            if r < 0.5 or not live:
                m.allocate()
            elif r < 0.9:
                m.free(rng.choice(live))
            elif r < 0.95:
                m.available()
            else:
                m.free_null()
        m.available(); m.errors(); m.destroy(); m.errors()
    return build


def recreate(m):
    m.create(40, 5)
    for _ in range(5): m.allocate()
    m.free(3)
    m.create(64, 2)          # the first pool is destroyed with blocks still in use
    m.allocate(); m.allocate(); m.allocate(); m.free(1); m.allocate()
    m.destroy(); m.destroy(); m.errors()


def single_block(m):
    m.create(4096, 1)
    for _ in range(50):
        h = m.allocate(); m.allocate(); m.free(h)
    m.available(); m.destroy(); m.errors()


def lifo_stack(m):
    m.create(32, 64)
    hs = [m.allocate() for _ in range(64)]
    order = hs[::3] + hs[1::3] + hs[2::3]
    for h in order: m.free(h)
    for _ in range(64): m.allocate()
    m.allocate(); m.errors()


tests = [
    test("s1", False, s1, "24 rounds up to 32; the freed block comes back before the untouched one, then the pool is full."),
    test("s2", False, s2, "Blocks 0 and 2 are freed; 2 was freed last, so it comes back first (handle 3), then 0 (handle 4)."),
    test("s3", False, s3, "Block sizes round up to multiples of 16; deallocate(nullptr) changes nothing."),
    test("h-recreate", True, recreate),
    test("h-single-block", True, single_block),
    test("h-lifo-order", True, lifo_stack),
    test("h-exhaust-refill-small", True, exhaust_refill(1, 10, 3)),
    test("h-exhaust-refill-big-blocks", True, exhaust_refill(4096, 1024, 1)),
    test("h-exhaust-refill-many", True, exhaust_refill(24, 1000, 1)),
]
for i, (size, count, ops) in enumerate([(8, 8, 200), (33, 50, 1000), (100, 300, 2000), (17, 1000, 2000)]):
    tests.append(test(f"h-random-{i}", True, random_ops(100 + i, size, count, ops)))
(here / "tests.json").write_text(json.dumps(tests, separators=(",", ":")) + "\n")
print(len(tests), "tests")
