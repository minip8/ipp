"""Regenerates tests.json deterministically from the Python reference solution, cross-checked
against a text search in the written-out bits."""
import json, random, importlib.util, pathlib

here = pathlib.Path(__file__).parent
spec = importlib.util.spec_from_file_location("solution", here / "solution.py")
mod = importlib.util.module_from_spec(spec); spec.loader.exec_module(mod)


def case(id, hidden, data, marker, explanation=None, want=None):
    got = mod.Solution().findMarker(list(data), marker)
    assert got == "".join(f"{b:08b}" for b in data).find(f"{marker:032b}"), id
    if want is not None: assert got == want, (id, got)
    t = {"id": id, "hidden": hidden, "ctorArgs": [], "calls": [{"method": "findMarker", "args": [data, marker]}], "expected": [got]}
    if explanation: t["explanation"] = explanation
    return t


def pack(bits):
    """Bytes for a string of bits, filled up with zeros."""
    bits += "0" * (-len(bits) % 8)
    return [int(bits[i:i + 8], 2) for i in range(0, len(bits), 8)]


def noise(rng, n):
    return "".join(rng.choice("01") for _ in range(n))


def near(rng, marker):
    """The marker with one wrong bit."""
    return f"{marker ^ 1 << rng.randrange(32):032b}"


rng = random.Random(683)
M = 0x1ACFF31D
bits = f"{M:032b}"
for _ in range(300):
    m = rng.choice([0, 1, 2**31, 2**32 - 1, rng.getrandbits(32)])
    case("check", True, pack(noise(rng, rng.randint(0, 40)) + rng.choice([f"{m:032b}", near(rng, m), ""]) + noise(rng, rng.randint(0, 20))), m)
tests = [
    case("s1", False, [0x0A, 0xBC, 0xDE, 0xF1, 0x23], 0xABCDEF12,
         "The example above: 2882400018 is 0xABCDEF12. Its first bit is bit 4, the fifth bit of the first byte.", want=4),
    case("s2", False, [7, 18, 52, 86, 120, 18, 52, 86, 120], 0x12345678,
         "305419896 is 0x12345678, the bytes 18, 52, 86, 120. They follow the first byte directly, so the marker starts at bit 8. The second copy does not count.", want=8),
    case("s3", False, [0, 0, 0], 0, "The marker is 32 zero bits, but only 24 bits were recorded.", want=-1),
    case("h-empty", True, [], 0, want=-1),
    case("h-exact", True, pack(bits), M, want=0),
    case("h-last-bit-missing", True, pack("0" + bits)[:4], M, want=-1),
    case("h-ends-with-data", True, pack("10110" * 8 + bits), M, want=40),
    case("h-zeros-after-ones", True, [255, 254, 0, 0, 0, 0, 0], 0, want=15),
    case("h-small-marker", True, [0, 0, 0, 1, 0, 0, 0, 0, 128], 1, want=0),
    case("h-small-marker-early", True, [1, 0, 0, 0, 0, 64], 1, want=10),
    case("h-all-ones", True, [127, 255, 255, 255, 0, 255, 255, 255, 255], 2**32 - 1, want=40),
    case("h-top-bit", True, pack("0000011" + "0" * 31), 2**31, want=6),
    case("h-restart-inside", True, pack("1" * 20 + f"{0xFFFF0F0F:032b}"), 0xFFFF0F0F, want=20),
    case("h-reversed-bytes", True, [0x78, 0x56, 0x34, 0x12, 0x00], 0x12345678, want=-1),
]
for i in range(8):  # every alignment
    tests.append(case(f"h-shift-{i}", True, pack(noise(rng, 64 + i) + near(rng, M) + bits + noise(rng, 30) + bits), M))
tests.append(case("h-near-misses", True, pack("".join(near(rng, M) + noise(rng, rng.randint(0, 7)) for _ in range(300))), M, want=-1))
tests.append(case("h-large-end", True, pack(noise(rng, 19990 * 8 + 3) + bits), M, want=19990 * 8 + 3))
tests.append(case("h-large-none", True, pack(("0" * 30 + "1") * 5000), 1, want=-1))
(here / "tests.json").write_text(json.dumps(tests, separators=(",", ":")) + "\n")
print(len(tests), "tests")
