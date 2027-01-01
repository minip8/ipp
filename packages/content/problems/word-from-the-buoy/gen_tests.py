"""Regenerates tests.json deterministically from the Python reference solution, cross-checked
against a decoder that uses struct and checks that all bytes together XOR to zero."""
import json, random, struct, importlib.util, pathlib

here = pathlib.Path(__file__).parent
spec = importlib.util.spec_from_file_location("solution", here / "solution.py")
mod = importlib.util.module_from_spec(spec); spec.loader.exec_module(mod)


def brute(raw):
    try:
        buoy, mixed, time, n = struct.unpack_from(">HBIB", bytes(raw))
        data = struct.unpack_from(f">{n}BB", bytes(raw), 8)
    except struct.error:
        return [0, 0, 0, 0, 0]
    whole = bytes(raw[:9 + n])
    odd = any(sum(b >> bit & 1 for b in whole) % 2 for bit in range(8))
    return [0 if odd else 1, buoy, int(f"{mixed:02x}"[0], 16), int(f"{mixed:02x}"[1], 16), time, *data[:-1]]


def message(buoy, version, urgency, time, data, flip=0, extra=()):
    raw = [*struct.pack(">HBIB", buoy, version * 16 + urgency, time, len(data)), *data]
    check = 0
    for b in raw: check ^= b
    return raw + [check ^ flip, *extra]


def case(id, hidden, raw, explanation=None):
    assert len(raw) <= 1000 and all(0 <= b <= 255 for b in raw), id
    got = mod.Solution().readMessage(list(raw))
    assert got == brute(raw), id
    t = {"id": id, "hidden": hidden, "ctorArgs": [], "calls": [{"method": "readMessage", "args": [raw]}], "expected": [got]}
    if explanation: t["explanation"] = explanation
    return t


rng = random.Random(77)


def rand(n, **more):
    return message(rng.randrange(2**16), rng.randrange(16), rng.randrange(16), rng.randrange(2**32), [rng.randrange(256) for _ in range(n)], **more)


for _ in range(3000):
    raw = rand(rng.randint(0, 6), flip=rng.choice([0, 0, 1, 128, 77]), extra=[rng.randrange(256) for _ in range(rng.randint(0, 3))])
    raw = raw[:rng.randint(0, len(raw))] if rng.random() < 0.4 else raw
    assert mod.Solution().readMessage(list(raw)) == brute(raw), raw

full = rand(255)
tests = [
    case("s1", False, [3, 232, 37, 101, 10, 200, 64, 3, 18, 0, 77, 117], "The message from the example. The check byte is 117, as it should be."),
    case("s2", False, [0, 9, 64, 0, 0, 1, 44, 1, 200, 7, 55, 55], "The XOR of the first nine bytes is 173 and the check byte is 7, so ok is 0. The fields are returned all the same. The two bytes after the check byte are ignored."),
    case("s3", False, [0, 9, 64, 0, 0, 1, 44, 4, 200, 7, 55, 55], "Byte 7 announces four data bytes, so there should be 13 bytes, but only 12 arrived."),
    case("h-empty", True, []),
    case("h-seven-bytes", True, [1, 2, 3, 4, 5, 6, 7]),
    case("h-header-only", True, [1, 2, 3, 4, 5, 6, 7, 0]),
    case("h-no-data", True, message(513, 1, 2, 67438087, [])),
    case("h-all-zero", True, [0] * 9),
    case("h-all-zero-extra", True, [0] * 40),
    case("h-largest-values", True, message(65535, 15, 15, 2**32 - 1, [255] * 4)),
    case("h-time-top-bit", True, message(32768, 8, 0, 2**31, [128])),
    case("h-check-missing", True, rand(5)[:-1]),
    case("h-extra", True, rand(6, extra=[1, 2, 3, 250])),
    case("h-wrong-check-extra", True, rand(6, flip=16, extra=[9, 9, 9])),
    case("h-full", True, full),
    case("h-full-cut", True, full[:-1]),
    case("h-full-wrong", True, rand(255, flip=1)),
    case("h-longest-input", True, rand(200, extra=[rng.randrange(256) for _ in range(791)])),
]
(here / "tests.json").write_text(json.dumps(tests, separators=(",", ":")) + "\n")
print(len(tests), "tests", [t["expected"][0][:6] for t in tests])
x = 0
for b in [0, 9, 64, 0, 0, 1, 44, 1, 200]: x ^= b
assert x == 173, x
