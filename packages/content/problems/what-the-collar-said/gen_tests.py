"""Writes tests.json for what-the-collar-said. encode() builds files from chosen values by the table in the statement, so the
expected lines are known without decoding; solution.py must agree. Run: python3 gen_tests.py"""
import json
import pathlib
import random

from solution import Solution

here = pathlib.Path(__file__).parent
rng = random.Random(267)
LETTERS = "abcdefghijklmnopqrstuvwxyz"


def varint(n):
    groups = []
    for _ in range(4):
        groups.append(n & 127)
        n >>= 7
    assert n == 0
    while len(groups) > 1 and groups[-1] == 0:
        groups.pop()
    return [g + 128 for g in groups[:-1]] + groups[-1:]


def encode(collar, name, start, records, flags=0, count=None, extra=(), pad=0):
    """A record is an elapsed time (a rest) or [elapsed, speed, east, north, temperature]."""
    body = [0x44, 0x47, 1, flags, *collar.to_bytes(2, "big")]
    body += (len(records) if count is None else count).to_bytes(2, "big")
    body += [len(name), *name.encode()]
    body += [pad] * {0: 0, 1: 3, 2: 2, 3: 1}[len(body) % 4]
    body += start.to_bytes(4, "big")
    lines, time = [f"collar {collar} {name}"], start
    for r in records:
        if isinstance(r, int):
            time += r
            body += [2, *varint(r)]
            lines.append(f"{time} rest")
            continue
        elapsed, speed, east, north, temperature = r
        time += elapsed
        body += [1, *varint(elapsed), *speed.to_bytes(2, "little")]
        body += east.to_bytes(2, "big", signed=True) + north.to_bytes(2, "big", signed=True)
        line = f"{time} speed {speed} moved {east} {north}"
        if flags % 2:
            body += temperature.to_bytes(1, "big", signed=True)
            line += f" temperature {temperature}"
        lines.append(line)
    assert time < 2**32
    return seal(body + list(extra)), lines


def seal(body):
    return list(body) + list((sum(body) % 65536).to_bytes(2, "big"))


def case(cid, data, lines, explanation=None):
    assert len(data) <= 30_000 and all(0 <= b <= 255 for b in data)
    assert Solution().decode(data) == lines, (cid, Solution().decode(data)[:5], lines[:5])
    t = {"id": cid, "hidden": explanation is None, "ctorArgs": [],
         "calls": [{"method": "decode", "args": [data]}], "expected": [lines]}
    if explanation:
        t["explanation"] = explanation
    return t


def good(cid, *args, explanation=None, **kw):
    return case(cid, *encode(*args, **kw), explanation)


def rand_name(n):
    return "".join(rng.choice(LETTERS) for _ in range(n)).capitalize()


def rand_records(n, small):
    top, far, hot = (127, 120, 40) if small else (200_000, 32767, 127)
    return [rng.randint(0, top) if rng.random() < 0.3 else
            [rng.randint(0, top), rng.randint(0, 255 if small else 65535), rng.randint(-far - 1, far),
             rng.randint(-far - 1, far), rng.randint(-hot - 1, hot)] for _ in range(n)]


for _ in range(3000):
    data, lines = encode(rng.randrange(65536), rand_name(rng.randint(0, 9)), rng.randrange(2**31),
                         rand_records(rng.randint(0, 5), rng.random() < 0.3), rng.randrange(256), pad=rng.randrange(256))
    assert Solution().decode(data) == lines
    # Cut short or padded, with a new checksum: the records no longer fill the space.
    body = data[:-2]
    cut = body[:rng.randint(8, len(body) - 1)]
    assert Solution().decode(seal(cut)) == ["bad records"]
    assert Solution().decode(seal(body + [2, 0])) == ["bad records"]
    data[rng.randrange(3, len(data) - 2)] ^= 1 << rng.randrange(8)
    assert Solution().decode(data) == ["bad checksum"]

simple = (12, "Juno", 1000, [[100, 257, 4, 15, 0], 90])
tests = [
    good("s1-no-temperature", *simple,
         explanation="The name takes up positions 9 to 12, so 3 bytes of padding follow. The start is 1000. Then come a fix after 100 seconds (speed bytes 1 and 1: 257) and a rest 90 seconds later."),
    good("s2-cold", 300, "Balto", 5000, [[60, 310, -4, 15, -21], [20, 0, 0, 0, 3]], flags=1,
         explanation="The name ends at position 13, and 2 bytes of padding follow. The speed bytes 54 and 1 mean 54 + 256 = 310, 255 252 is -4, and the temperature byte 235 is 235 - 256 = -21."),
    case("s3-too-many-bytes", encode(*simple, extra=[2, 5])[0], ["bad records"],
         "The file of the first sample with two more bytes, 2 and 5, before the checksum, which is right for them. The count says 2 records, so these bytes belong to nothing."),
    good("name-of-three", 7, "Rex", 50, [[1, 514, 1, 1, 1]]),
    good("name-of-seven", 7, "Snowfox", 50, [3], pad=255),
    good("no-name-no-records", 65535, "", 2**32 - 1, []),
    good("varint-edges", 1, "Ada", 0, [0, 127, 128, 16383, 16384, 2097151, 2097152, 268435455, [261, 1, 1, 1, 1]]),
    good("extremes", 256, "Moss", 1, [[1, 65535, -32768, 32767, -128], [2, 256, 32767, -32768, 127], [3, 1, -1, -1, -1]],
         flags=1),
    good("other-flags", 2, "Kit", 9, [[5, 99, -2, 2, 0], 5], flags=0xFE),
    good("all-flags", 2, "Kit", 9, [[5, 99, -2, 2, -7], 5], flags=0xFF),
    case("empty", [], ["bad header"]),
    case("nine-bytes", [0x44, 0x47, 1, 0, 0, 1, 0, 0, 0], ["bad header"]),
    case("wrong-version", seal([0x44, 0x47, 2, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]), ["bad header"]),
    case("no-room-for-the-name", seal([0x44, 0x47, 1, 0, 0, 1, 0, 0]), ["bad records"]),
    case("wrong-checksum", encode(*simple)[0][:-1] + [0], ["bad checksum"]),
    case("unknown-kind", seal(encode(5, "Ib", 7, [3])[0][:-4] + [3, 3]), ["bad records"]),
    case("count-too-high", encode(5, "Ib", 7, [3, 4], count=3)[0], ["bad records"]),
    case("count-too-low", encode(5, "Ib", 7, [3, 4], count=1)[0], ["bad records"]),
    case("record-runs-into-checksum", seal(encode(5, "Ib", 7, [[3, 1, 1, 1, 1]])[0][:-4]), ["bad records"]),
    good("random-small-values", 77, "Yukon", 123456, rand_records(12, True), flags=1),
    good("random", 40000, "Nanook", 3 * 10**9, rand_records(60, False), flags=1),
    good("large", 513, "Aurora", 10**9, rand_records(2500, False), flags=1),
]
assert sum(encode(513, "x", 1, rand_records(2500, False), 1)[0]) > 10 * 65536
(here / "tests.json").write_text("[\n" + ",\n".join(json.dumps(t, separators=(",", ":")) for t in tests) + "\n]\n")
print(len(tests), "tests")
