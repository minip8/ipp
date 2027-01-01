"""Regenerates tests.json deterministically from the Python reference solution, cross-checked
against the last stretch of equal readings found in the whole history, and against the bit-parallel
version in the notes."""
import json, random, importlib.util, pathlib

here = pathlib.Path(__file__).parent
spec = importlib.util.spec_from_file_location("solution", here / "solution.py")
mod = importlib.util.module_from_spec(spec); spec.loader.exec_module(mod)


def brute(steady, hold, readings):
    out = [[0, 0, 0] for _ in readings]
    for b in range(8):
        bits = [r >> b & 1 for r in readings]
        # The state after reading i is the value of the latest stretch of `steady` equal readings.
        states = [0]
        for i in range(len(bits)):
            last = bits[i + 1 - steady:i + 1] if i + 1 >= steady else [0, 1]
            states.append(last[0] if len(set(last)) == 1 else states[-1])
        for i in range(len(bits)):
            if states[i + 1] > states[i]:
                out[i][0] |= 1 << b
                if i + hold < len(bits) and all(states[i + 1:i + hold + 2]): out[i + hold][2] |= 1 << b
            if states[i + 1] < states[i]: out[i][1] |= 1 << b
    return out


def upright(readings):
    """Push and release for steady = 4."""
    state = c0 = c1 = 0
    out = []
    for levels in readings:
        d = levels ^ state
        c1 = (c1 ^ c0) & d
        c0 = ~c0 & d
        flip = d & ~(c0 | c1)
        state ^= flip
        out.append([flip & state, flip & ~state])
    return out


def case(id, hidden, steady, hold, readings, explanation=None):
    o = mod.ButtonPanel(steady, hold)
    got = [o.sample(r) for r in readings]
    assert got == brute(steady, hold, readings), id
    if steady == 4: assert [g[:2] for g in got] == upright(readings), id
    t = {"id": id, "hidden": hidden, "ctorArgs": [steady, hold], "calls": [{"method": "sample", "args": [r]} for r in readings], "expected": got}
    if explanation: t["explanation"] = explanation
    return t


def fingers(rng, n, longest, noise, buttons=8):
    """Real pushes of random length, with bounces just after every change."""
    readings = [0] * n
    for b in range(buttons):
        i, level = rng.randint(0, longest), 1
        while i < n:
            stretch = rng.randint(1, longest)
            for j in range(i, min(n, i + stretch)):
                value = level if j - i >= noise else rng.randint(0, 1)
                readings[j] |= value << b
            i, level = i + stretch, 1 - level
    return readings


rng = random.Random(23)
for _ in range(1500):
    case("check", True, rng.randint(1, 5), rng.randint(1, 8), fingers(rng, rng.randint(1, 40), rng.randint(1, 15), rng.randint(0, 3)))

tests = [
    case("s1", False, 2, 3, [1, 0, 1, 1, 0, 1, 1, 0, 0], "Button 0 goes down with the fourth reading. The single 0 after it does not change the state, so the button is held three readings later. Two readings of 0 in a row release it."),
    case("s2", False, 3, 2, [6, 6, 4, 6, 6, 6, 0], "Button 2 reads 1 from the start and is down after three readings (bit 2 is 4). Button 1 is interrupted by the third reading, so its three in a row end at the sixth. Button 2 is held two readings after it went down, at the fifth."),
    case("s3", False, 1, 2, [128, 128, 0, 128, 128, 128, 128], "With steady = 1 every change counts at once. Button 7 goes up exactly two readings after it went down, so it is released and not held. The second push lasts long enough and is reported as held once."),
    case("h-silent", True, 4, 5, [0] * 12),
    case("h-flutter", True, 2, 1, [255, 0] * 15 + [255, 255, 255, 0, 255, 0, 0, 255]),
    case("h-all-together", True, 4, 6, [255] * 12 + [0] * 6 + [255] * 3 + [0] + [255] * 4),
    case("h-opposite", True, 3, 4, ([170] * 5 + [85] * 5) * 5),
    case("h-release-at-hold", True, 3, 3, [1] * 3 + [0] * 3 + [1] * 4 + [0] * 3 + [1] * 3 + [0] * 2 + [1] * 5),
    case("h-hold-one", True, 1, 1, [1, 1, 0, 1, 0, 3, 3, 2, 2]),
    case("h-push-again", True, 2, 6, [2, 2, 2, 2, 0, 0, 2, 2, 2, 2, 2, 2, 2, 2, 2]),
    case("h-never-held", True, 5, 10**6, [16] * 40 + [0] * 10),
    case("h-long-steady", True, 1000, 200, [8] * 999 + [0] + [8] * 1250),
]
for i, (n, steady, hold, longest, noise) in enumerate([(60, 2, 4, 9, 1), (200, 4, 10, 25, 3), (400, 4, 20, 40, 5), (500, 7, 30, 70, 6), (500, 1, 3, 6, 0)]):
    tests.append(case(f"h-rand-{i}", True, steady, hold, fingers(rng, n, longest, noise)))
tests.append(case("h-noise", True, 3, 5, [rng.randrange(256) for _ in range(400)]))
(here / "tests.json").write_text(json.dumps(tests, separators=(",", ":")) + "\n")
print(len(tests), "tests")
