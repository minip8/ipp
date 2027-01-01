"""Regenerates tests.json deterministically from the Python reference solution, cross-checked
against a comparison of every address with every block through Python's ipaddress module."""
import ipaddress, json, random, importlib.util, pathlib

here = pathlib.Path(__file__).parent
spec = importlib.util.spec_from_file_location("solution", here / "solution.py")
mod = importlib.util.module_from_spec(spec); spec.loader.exec_module(mod)


def brute(blocks, addresses):
    nets = [ipaddress.ip_network(b, strict=False) for b in blocks]
    return [next((i for i, net in enumerate(nets) if ipaddress.ip_address(a) in net), -1) for a in addresses]


def case(id, hidden, blocks, addresses, explanation=None):
    got = mod.Solution().firstClaims(list(blocks), list(addresses))
    if len(blocks) * len(addresses) <= 50000: assert got == brute(blocks, addresses), id
    t = {"id": id, "hidden": hidden, "ctorArgs": [], "calls": [{"method": "firstClaims", "args": [blocks, addresses]}], "expected": [got]}
    if explanation: t["explanation"] = explanation
    return t


def text(x): return ".".join(str(x >> s & 255) for s in (24, 16, 8, 0))


def near(rng, x, n):
    """An address that shares the first n bits of x; the rest is random."""
    return x >> (32 - n) << (32 - n) | rng.getrandbits(32) & ((1 << (32 - n)) - 1)


def rand(rng, blocks, addresses, seeds, low, high):
    """Everything is grown from a few seed addresses, so that blocks nest and repeat."""
    roots = [rng.getrandbits(32) for _ in range(seeds)]
    some = lambda: near(rng, rng.choice(roots), rng.randint(low, 32))
    return [f"{text(some())}/{rng.randint(low, high)}" for _ in range(blocks)], [text(some()) for _ in range(addresses)]


rng = random.Random(83)
tests = [
    case("s1", False, ["172.20.5.9/16", "172.20.5.0/24", "9.9.9.9/32", "172.16.0.0/12"], ["172.20.5.77", "172.31.0.1", "9.9.9.8"],
         "The first address is in blocks 0, 1 and 3, the second only in block 3, and the third in none."),
    case("s2", False, ["200.1.1.128/25", "200.1.1.1/25", "0.0.0.0/0"], ["200.1.1.127", "200.1.1.128", "3.4.5.6"],
         "Block 0 holds the addresses that end in 128 to 255 and block 1 those that end in 0 to 127. Block 2 contains every address."),
    case("s3", False, ["50.60.70.80/32", "50.60.70.81/31", "50.60.70.80/32"], ["50.60.70.80", "50.60.70.81", "50.60.70.82"],
         "Block 1 contains exactly the addresses ending in 80 and 81. Block 2 repeats block 0 and never comes first."),
    case("h-no-blocks", True, [], ["0.0.0.0", "255.255.255.255"]),
    case("h-all-first", True, ["255.1.2.3/0", "10.0.0.0/8", "10.0.0.1/32"], ["10.0.0.1", "0.0.0.0", "255.255.255.255"]),
    case("h-halves", True, ["130.0.0.0/1", "1.0.0.0/1"], ["127.255.255.255", "128.0.0.0", "0.0.0.0", "255.255.255.255"]),
    case("h-ends", True, ["0.0.0.0/32", "255.255.255.255/32", "255.255.255.0/30", "0.0.0.7/30"], ["0.0.0.0", "0.0.0.1", "0.0.0.4", "0.0.0.8", "255.255.255.255", "255.255.255.3", "255.255.255.4"]),
    case("h-every-length-short-first", True, [f"198.51.100.37/{n}" for n in range(8, 33)], [text(near(rng, 0xC6336425 ^ (1 << (31 - n) if n < 32 else 0), min(n + 1, 32))) for n in range(33)]),
    case("h-every-length-long-first", True, [f"198.51.100.37/{n}" for n in range(32, -1, -1)], [text(near(rng, 0xC6336425 ^ (1 << (31 - n) if n < 32 else 0), min(n + 1, 32))) for n in range(33)]),
    case("h-similar-text", True, ["1.12.1.1/32", "11.2.1.1/32", "1.1.21.1/32", "112.1.1.0/24"], ["11.2.1.1", "1.12.1.1", "112.1.1.1", "1.1.2.11", "1.1.21.1"]),
]
for i, a in enumerate([(5, 20, 1, 24, 32), (30, 40, 2, 20, 32), (100, 200, 4, 8, 32), (200, 200, 3, 1, 31), (200, 200, 10, 26, 32)]):
    tests.append(case(f"h-rand-{i}", True, *rand(rng, *a)))
tests.append(case("h-some-unmatched", True, *rand(rng, 400, 300, 400, 24, 32)))
b, q = rand(rng, 4000, 3500, 2000, 25, 32)  # most addresses are only in the last block
tests.append(case("h-large", True, b + ["77.0.0.0/0"], q))
for _ in range(1500): case("check", True, *rand(rng, rng.randint(1, 12), 12, rng.randint(1, 3), rng.choice([0, 16, 28]), 32))
(here / "tests.json").write_text(json.dumps(tests, separators=(",", ":")) + "\n")
print(len(tests), "tests")
print(sum(tests[-1]["expected"][0]) // 3500, "blocks before the match on average in the last test")
