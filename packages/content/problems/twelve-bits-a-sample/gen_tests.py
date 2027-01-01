"""Regenerates tests.json deterministically from the Python reference solution, cross-checked
against writing every row as a string of bits."""
import json, random, importlib.util, pathlib

here = pathlib.Path(__file__).parent
spec = importlib.util.spec_from_file_location("solution", here / "solution.py")
mod = importlib.util.module_from_spec(spec); spec.loader.exec_module(mod)

def brute_pack(samples, align, filler=lambda: "0"):
    """The buffer for these samples; filler gives each bit that belongs to no sample."""
    out = []
    for row in samples:
        bits = "".join(f"{s:012b}"[::-1] for s in row)
        while len(bits) % (8 * align): bits += filler()
        out += [int(bits[i:i + 8][::-1], 2) for i in range(0, len(bits), 8)]
    return out


def brute_unpack(buffer, rows, cols):
    size = len(buffer) // rows
    out = []
    for r in range(rows):
        bits = "".join(f"{b:08b}"[::-1] for b in buffer[r * size:(r + 1) * size])
        out.append([int(bits[12 * c:12 * c + 12][::-1], 2) for c in range(cols)])
    return out


def case(id, hidden, rows, cols, align, calls, explanation=None):
    o = mod.RawFrame(rows, cols, align)
    got = []
    for method, arg in calls:
        if method == "unpack":
            got.append(o.unpack(list(arg)))
            assert got[-1] == brute_unpack(arg, rows, cols), id
        else:
            got.append(o.pack([list(r) for r in arg]))
            assert got[-1] == brute_pack(arg, align), id
    t = {"id": id, "hidden": hidden, "ctorArgs": [rows, cols, align], "calls": [{"method": m, "args": [a]} for m, a in calls], "expected": got}
    if explanation: t["explanation"] = explanation
    return t


def frame(rng, rows, cols): return [[rng.choice([rng.randrange(4096), rng.randrange(4096), 0, 4095]) for _ in range(cols)] for _ in range(rows)]
def dirty(rng, rows, cols, align): return brute_pack(frame(rng, rows, cols), align, lambda: rng.choice("01"))


rng = random.Random(641)
def both(rows, cols, align): return rows, cols, align, [("unpack", dirty(rng, rows, cols, align)), ("pack", frame(rng, rows, cols))]


for _ in range(300): case("check", True, *both(rng.randint(1, 4), rng.randint(1, 12), 2 ** rng.randint(0, 5)))
tests = [
    case("s1", False, 2, 3, 4, [("unpack", [33, 67, 101, 135, 169, 7, 0, 5, 1, 0, 0, 255, 15, 0, 0, 0]), ("pack", [[801, 1620, 2439], [1, 0, 4095]])],
         "Each row takes 36 bits and is filled up to 8 bytes. The filling is ignored when reading and zero when writing."),
    case("s2", False, 1, 2, 1, [("unpack", [255, 15, 0]), ("unpack", [0, 240, 255]), ("pack", [[256, 1]])],
         "Two samples fill three bytes exactly. In the first buffer the twelve lowest bits are 1, in the second the twelve highest. 256 is bit 8 of the row, and the 1 after it is bit 12, so the second byte is 1 + 16."),
    case("s3", False, 2, 1, 2, [("unpack", [52, 242, 255, 15]), ("pack", [[564], [4095]])],
         "One sample takes a byte and a half, so each row is 2 bytes. The upper half of the second byte belongs to no sample: 242 counts only as 2, and 2 * 256 + 52 = 564."),
    case("h-odd-no-filling", True, *both(3, 5, 1)),
    case("h-exact-fit", True, *both(3, 8, 4)),
    case("h-one-over", True, *both(3, 9, 4)),
    case("h-exact-fit-64-odd", True, *both(2, 85, 64)),
    case("h-just-over-64", True, *both(2, 43, 64)),
    case("h-just-under-64", True, *both(2, 42, 64)),
    case("h-single", True, *both(1, 1, 128)),
    case("h-column", True, *both(40, 1, 8)),
    case("h-all-ones", True, 2, 7, 16, [("unpack", [255] * 32), ("pack", [[4095] * 7] * 2), ("unpack", [0] * 32)]),
]
for i, a in enumerate([(7, 10, 8), (10, 31, 16), (20, 50, 32)]): tests.append(case(f"h-rand-{i}", True, *both(*a)))
tests.append(case("h-wide", True, *both(1, 3001, 64)))
tests.append(case("h-large", True, *both(45, 101, 64)))
(here / "tests.json").write_text(json.dumps(tests, separators=(",", ":")) + "\n")
print(len(tests), "tests")
