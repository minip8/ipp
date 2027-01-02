"""Regenerates tests.json deterministically. C++ only, so the expected values come from a small model:
blocks are numbered in order, and a request fails exactly when the test makes it fail."""
import json, random, pathlib

here = pathlib.Path(__file__).parent


class Script:
    def __init__(self):
        self.calls, self.expected, self.live, self.next = [], [], set(), 0

    def do(self, method, *args, result=None):
        self.calls.append({"method": method, "args": list(args)})
        self.expected.append(result)

    def offset(self, b):
        assert 0 <= b < 4096 and b % 16 == 0
        self.do("baseOffset", b)

    def alloc(self, size, al):
        assert 0 <= size <= 100_000 and 1 <= al <= 4096 and al & (al - 1) == 0
        self.do("allocate", size, al, result=self.next)
        self.live.add(self.next)
        self.next += 1
        assert len(self.live) <= 300
        return self.next - 1

    def near_max(self, below, al):
        assert 0 <= below <= 10_000 and 1 <= al <= 4096 and al & (al - 1) == 0
        self.do("allocateNearMax", below, al, result=-1)

    def failing(self, size, al):
        self.do("allocateFailing", size, al, result=-1)

    def free(self, h):
        self.live.remove(h)
        self.do("free", h)

    def check(self):
        self.do("baseBlocks", result=len(self.live))
        self.do("errors", result=[])

    def finish(self):
        for h in sorted(self.live):
            self.free(h)
        self.check()


def case(id, hidden, build, explanation=None):
    s = Script()
    build(s)
    assert len(s.calls) <= 2000, id
    t = {"id": id, "hidden": hidden, "ctorArgs": [], "calls": s.calls, "expected": s.expected}
    if explanation:
        t["explanation"] = explanation
    return t


def s1(s):
    s.alloc(100, 64); s.alloc(10, 4096); s.do("baseBlocks", result=2); s.free(0)
    s.do("baseBlocks", result=1); s.failing(10, 32); s.do("errors", result=[])


def s2(s):
    s.offset(4080); s.alloc(20, 16); s.alloc(20, 32); s.offset(0); s.alloc(20, 32); s.finish()


def s3(s):
    s.alloc(0, 8); s.near_max(0, 16); s.do("freeNull"); s.check(); s.free(0); s.check()


def offsets(aligns, sizes, offs):
    def build(s):
        for o in offs:
            s.offset(o)
            for a in aligns:
                for n in sizes:
                    s.alloc(n, a)
            s.finish()
    return build


def near_max(s):
    for a in (1, 16, 64, 4096):
        for below in (0, 1, 5, 7, 8, a - 1, a, a + 3, a + 6, a + 7, a + 100, 9000):
            s.near_max(below, a)
    s.check()
    s.alloc(5, 64); s.finish()


def failing(s):
    for i in range(11):
        s.failing(50 * i, 2**i); s.alloc(50, 2**i)
    s.check(); s.finish()


def rand(seed, ops, biggest):
    def build(s):
        rng = random.Random(seed)
        for _ in range(ops):
            r = rng.random()
            if r < 0.15: s.offset(16 * rng.randrange(256))
            elif r < 0.6 or not s.live: s.alloc(rng.randint(0, biggest), 2 ** rng.randint(0, 12))
            elif r < 0.95: s.free(rng.choice(sorted(s.live)))
            else: s.check()
        s.finish()
    return build


ALL = [2**i for i in range(13)]
tests = [
    case("s1", False, s1, "Two blocks are in use, and one after the first is freed. The last request gets no memory, so it returns nullptr and no block stays in use."),
    case("s2", False, s2, "The base blocks start just below and exactly at a multiple of 4096. All three addresses must be aligned, and every block is freed in the end."),
    case("s3", False, s3, "A block of 0 bytes still has an address that is freed later. SIZE_MAX bytes and more cannot be asked for, so that request returns nullptr."),
    case("h-aligned-base", True, offsets(ALL, (1, 7, 100), (0, 2048, 1024, 256))),
    case("h-just-below", True, offsets(ALL, (0, 1, 8, 33), (4080, 2032, 1008, 48))),
    case("h-just-above", True, offsets(ALL, (0, 1, 8, 33), (16, 32, 80, 144))),
    case("h-near-max", True, near_max),
    case("h-no-memory", True, failing),
    case("h-many-blocks", True, offsets([8, 32, 128, 4096], range(70), (16,))),
    case("h-large-blocks", True, offsets([16, 4096], (99_999, 100_000), (0, 16, 4080))),
] + [case(f"h-random-{i}", True, rand(i, ops, big)) for i, (ops, big) in enumerate([(100, 40), (500, 300), (1500, 2000)])]
(here / "tests.json").write_text(json.dumps(tests, separators=(",", ":")) + "\n")
print(len(tests), "tests")
