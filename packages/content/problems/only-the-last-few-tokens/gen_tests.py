"""Regenerates tests.json deterministically from the Python reference solution, cross-checked against attention over the
whole text with a mask."""
import json, random, importlib.util, pathlib

here = pathlib.Path(__file__).parent
spec = importlib.util.spec_from_file_location("solution", here / "solution.py")
mod = importlib.util.module_from_spec(spec); spec.loader.exec_module(mod)


def masked(window, heads, kv, width, q, k, v):
    n, out = len(q), []
    for i in range(n):
        row = []
        for h in range(heads):
            g = next(g for g in range(kv) if g * (heads // kv) <= h < (g + 1) * (heads // kv))
            weight = [max(0, sum(q[i][h * width + x] * k[t][g * width + x] for x in range(width))) if i - window < t <= i else 0 for t in range(n)]
            row += [sum(weight[t] * v[t][g * width + x] for t in range(n)) for x in range(width)]
        out.append(row)
    return out


def case(id, shape, q, k, v, parts, explanation=None):
    """parts: the sizes of the calls. 0 is a step, anything else a prefill."""
    window, heads, kv, width = shape
    assert 1 <= window <= 512 and 1 <= kv <= heads <= 16 and heads % kv == 0 and 1 <= width <= 16
    n = len(q)
    assert len(k) == len(v) == n <= 2000 and sum(p or 1 for p in parts) == n
    assert all(len(r) == heads * width for r in q) and all(len(r) == kv * width for r in k + v)
    assert all(abs(x) <= 100 for m in (q, k, v) for r in m for x in r)
    o = mod.WindowAttention(*shape)
    calls, got, at = [], [], 0
    for p in parts:
        args = [m[at:at + p] if p else m[at] for m in (q, k, v)]
        calls.append({"method": "prefill" if p else "step", "args": args})
        got.append((o.prefill if p else o.step)(*args))
        at += p or 1
    if n * min(n, window) * heads * width <= 300000:
        assert [r for p, g in zip(parts, got) for r in (g if p else [g])] == masked(*shape, q, k, v), id
    t = {"id": id, "hidden": explanation is None, "ctorArgs": list(shape), "calls": calls, "expected": got}
    if explanation: t["explanation"] = explanation
    return t


def rand(rng, shape, parts, high=100):
    n, (_, heads, kv, width) = sum(p or 1 for p in parts), shape
    m = lambda size: [[rng.randint(-high, high) for _ in range(size)] for _ in range(n)]
    return shape, m(heads * width), m(kv * width), m(kv * width), parts


rng = random.Random(622)
tests = [
    case("s1", (2, 2, 1, 1), [[1, -1], [2, 1], [1, -3], [1, 1]], [[2], [-1], [3], [1]], [[5], [7], [1], [4]], [3, 0],
         "The token of the step sees the third token and itself: 3 * 1 + 1 * 4 = 7 for both heads."),
    case("s2", (3, 1, 1, 2), [[1, 0], [1, 1], [0, 2]], [[1, 1], [2, -1], [-5, 1]], [[1, 2], [3, 4], [5, 6]], [0, 0, 0],
         "Head 0 has vectors of two numbers. For the last token the weights are 2, 0 (from -2) and 2, so the result is 2 * [1, 2] + 2 * [5, 6]."),
    case("s3", (1, 4, 2, 1), [[1, 2, 3, 4], [1, 1, 1, 1]], [[1, 10], [1, -1]], [[1, 1], [6, 6]], [2],
         "With a window of 1 each token sees only itself. Query heads 0 and 1 use the first key and value, heads 2 and 3 the second."),
    case("h-prompt-shorter", *rand(rng, (8, 2, 1, 2), [5] + [0] * 12)),
    case("h-prompt-equal", *rand(rng, (6, 4, 2, 2), [6] + [0] * 8)),
    case("h-prompt-longer", *rand(rng, (4, 4, 2, 2), [15] + [0] * 6)),
    case("h-prompt-much-longer", *rand(rng, (3, 3, 3, 3), [50, 0, 0])),
    case("h-many-prefills", *rand(rng, (5, 6, 2, 2), [3, 4, 0, 11, 1, 0, 5, 2, 7, 0])),
    case("h-only-steps", *rand(rng, (7, 6, 3, 1), [0] * 40)),
    case("h-window-never-full", *rand(rng, (512, 2, 2, 4), [20, 0, 0, 9])),
    case("h-window-one", *rand(rng, (1, 2, 1, 3), [4, 0, 3])),
    case("h-sharing-uneven", *rand(rng, (4, 15, 3, 1), [9, 0, 0])),
    case("h-big-results", (280, 1, 1, 16), *([[100] * 16] * 286 for _ in range(3)), [281] + [0] * 5),
    case("h-rand", *rand(rng, (16, 8, 4, 3), [40] + [0] * 60)),
    case("h-large", *rand(rng, (64, 8, 2, 4), [150] + [0] * 130)),
    case("h-large-window", *rand(rng, (300, 2, 1, 4), [600] + [0] * 200, 9)),
]
(here / "tests.json").write_text(json.dumps(tests, separators=(",", ":")) + "\n")
print(len(tests), "tests")
