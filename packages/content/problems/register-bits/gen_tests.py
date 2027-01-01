"""Regenerates tests.json deterministically from the Python reference solution, cross-checked
against a list of 32 separate bits."""
import json, random, importlib.util, pathlib

here = pathlib.Path(__file__).parent
spec = importlib.util.spec_from_file_location("solution", here / "solution.py")
mod = importlib.util.module_from_spec(spec); spec.loader.exec_module(mod)

N, S, P = "swapNeighbours", "swapPositions", "parity"
TOP = 2**32 - 1


def brute(value, calls):
    bits = [int(c) for c in f"{value:032b}"][::-1]
    out = []
    for method, *args in calls:
        if method == P:
            out.append(sum(bits) % 2)
            continue
        if method == N:
            bits = [bits[k + 1 if k % 2 == 0 else k - 1] for k in range(32)]
        else:
            i, j = args
            bits[i], bits[j] = bits[j], bits[i]
        out.append(sum(2**k for k in range(32) if bits[k]))
    return out


def case(id, hidden, value, calls, explanation=None):
    r = mod.Register(value)
    got = [getattr(r, m)(*a) for m, *a in calls]
    assert got == brute(value, calls), id
    t = {"id": id, "hidden": hidden, "ctorArgs": [value], "calls": [{"method": m, "args": a} for m, *a in calls], "expected": got}
    if explanation: t["explanation"] = explanation
    return t


def rand(rng, n):
    return [rng.choice([(N,), (P,), (S, rng.randrange(32), rng.randrange(32))]) for _ in range(n)]


rng = random.Random(3)
tests = [
    case("s1", False, 75, [(N,), (P,), (S, 7, 4), (S, 0, 1)], "75 is 01001011 in its low byte. Swapping neighbours gives 10000111, which has four 1-bits; moving the 1 from bit 7 to bit 4 gives 00010111."),
    case("s2", False, 2**31, [(P,), (N,), (S, 30, 0), (P,)], "The single 1 goes from bit 31 to bit 30 and then to bit 0, so the number of 1-bits stays odd."),
    case("s3", False, 6, [(N,), (N,), (S, 2, 2)], "110 becomes 1001 and then 110 again. Swapping a bit with itself changes nothing."),
    case("h-zero", True, 0, [(P,), (N,), (S, 0, 31), (P,)]),
    case("h-ones", True, TOP, [(P,), (N,), (S, 31, 0), (S, 5, 5), (P,)]),
    case("h-even-bits", True, 0x55555555, [(N,), (P,), (N,), (S, 0, 31), (P,)]),
    case("h-odd-bits", True, 0xAAAAAAAA, [(N,), (S, 31, 0), (N,), (P,)]),
    case("h-high", True, 2**31 + 2**30 + 2**29, [(P,), (N,), (S, 31, 28), (S, 28, 31), (S, 29, 1), (P,)]),
    case("h-parity-halves", True, 2**16 + 1, [(P,), (S, 16, 15), (P,), (S, 0, 31), (P,)]),
]
tests += [case(f"h-one-bit-{b}", True, TOP ^ 1 << b, [(P,), (N,), (S, b, b ^ 1), (S, 31 - b, b), (P,)]) for b in (0, 15, 16, 31)]
for i, n in enumerate([20, 100, 400]):
    tests.append(case(f"h-rand-{i}", True, rng.getrandbits(32), rand(rng, n)))
tests.append(case("h-walk", True, 1, [(S, i, i + 1) for i in range(31)] + [(N,)] + [(S, i, i - 1) for i in range(30, 0, -1)] + [(P,)]))
tests.append(case("h-many", True, rng.getrandbits(32), rand(rng, 2000)))
(here / "tests.json").write_text(json.dumps(tests, separators=(",", ":")) + "\n")
print(len(tests), "tests", tests[0]["expected"], tests[1]["expected"], tests[2]["expected"])
