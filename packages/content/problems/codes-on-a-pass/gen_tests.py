"""Regenerates tests.json deterministically from the Python reference solution, cross-checked
against the codes the strings were packed from and a prefix test of every pair."""
import json, random, importlib.util, pathlib

here = pathlib.Path(__file__).parent
spec = importlib.util.spec_from_file_location("solution", here / "solution.py")
mod = importlib.util.module_from_spec(spec); spec.loader.exec_module(mod)

def brute(accepted, method, codes):
    if method == "unpack": return list(codes)
    if method == "exact": return [c for c in codes if c in accepted]
    out = []
    for c in codes:
        out += [a for a in accepted if a.startswith(c) and a not in out]
    return out


def case(id, hidden, accepted, calls, explanation=None):
    """`calls` holds (method, codes on the pass)."""
    assert len(set(accepted)) == len(accepted) <= 5000 and sum(map(len, accepted)) <= 50000 and len(calls) <= 50
    o, packed, got = mod.Gate(list(accepted)), [], []
    for method, codes in calls:
        assert len(set(codes)) == len(codes) <= 5000 and all(1 <= len(c) <= 99 for c in [*codes, *accepted])
        packed.append("".join(f"{len(c):02}{c}" for c in codes))
        got.append(getattr(o, method)(packed[-1]))
        if len(accepted) * len(codes) <= 10**5: assert got[-1] == brute(accepted, method, codes), id
    t = {"id": id, "hidden": hidden, "ctorArgs": [accepted], "calls": [{"method": m, "args": [p]} for (m, _), p in zip(calls, packed)], "expected": got}
    if explanation: t["explanation"] = explanation
    return t


def codes(rng, n, alphabet, longest):
    return list(dict.fromkeys("".join(rng.choices(alphabet, k=rng.randint(1, longest))) for _ in range(n)))


def all3(*passes):
    return [(m, p) for p in passes for m in ("unpack", "exact", "covered")]


def rand(rng, n, m, alphabet, longest, passes):
    return codes(rng, n, alphabet, longest), all3(*(codes(rng, m, alphabet, longest) for _ in range(passes)))


ALL = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789"
rng = random.Random(312)
tests = [
    case("s1", False, ["POOL2", "SKI", "POOL1", "SPA", "POOL2VIP"], all3(["SKI", "POOL2", "POOL"]),
         "POOL is not itself an accepted code, so exact leaves it out. In covered it adds only POOL1, because POOL2 has already listed the other two."),
    case("s2", False, ["42", "42A", "7"], all3(["42A", "4", "77"]),
         "The string is 0342A0140277. The code 42A covers only itself, 4 then adds 42, and 77 covers nothing, because 7 does not start with 77."),
    case("s3", False, ["ZIP", "BOAT", "ZOO"], all3(["Z", "B"], []),
         "Z covers ZIP and ZOO in the order of the gate's list, then B covers BOAT. The second pass is empty."),
    case("h-single", True, ["A"], all3(["A"], ["B"], ["AA"])),
    case("h-general-first", True, ["ABC", "AB", "ABCD", "A", "B"], all3(["AB", "ABCD", "A", "ABC"], ["ABCD", "ABC", "AB", "A"])),
    case("h-looks-like-lengths", True, ["02", "0202", "03ABC", "1"], all3(["02", "0202", "01"], ["0", "03", "1", "0303"])),
    case("h-hidden-in-text", True, ["SKI", "IS", "A03SKI"], all3(["XSKI", "SKIS", "A03SKI"], ["A03", "S"])),
    case("h-long", True, ["Q" * 99, "Q" * 98, "Q" * 10, "R" * 99], all3(["Q" * 99, "Q" * 10, "R" * 98], ["Q" * 9])),
    case("h-length-ten", True, ["ABCDEFGHIJ", "ABCDEFGHIJK"], all3(["ABCDEFGHIJ", "ABCDEFGHI"])),
]
for i, a in enumerate([(6, 4, "AB", 3, 5), (20, 10, "A1", 5, 5), (60, 30, "AB0", 6, 5), (300, 150, "XYZ12", 5, 3), (1000, 90, ALL, 3, 2)]):
    tests.append(case(f"h-rand-{i}", True, *rand(rng, *a)))
accepted = list(dict.fromkeys("".join(rng.choices(ALL, k=8)) for _ in range(3700)))
mixed = list(dict.fromkeys([a[:rng.choice([3, 6, 8])] for a in rng.sample(accepted, 1000)] + ["".join(rng.choices(ALL, k=6)) for _ in range(3000)]))
rng.shuffle(mixed)
tests.append(case("h-large", True, accepted, [("covered", mixed), ("exact", mixed), ("covered", mixed[::-1])]))
(here / "tests.json").write_text(json.dumps(tests, separators=(",", ":")) + "\n")
print(len(tests), "tests")
