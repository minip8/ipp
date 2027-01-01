"""Regenerates tests.json deterministically from the Python reference solution run in the harness,
cross-checked against writing each request's text alone and then working out from the lengths when
each request holds a slot."""
import json, random, pathlib

here = pathlib.Path(__file__).parent
scope = {}
exec((here / "solution.py").read_text() + "\n" + (here / "harness.py").read_text(), scope)


def brute(follow, prompts, limits, slots, stop_token, stop_sequences):
    stops = {tuple(s) for s in stop_sequences} | {(stop_token,)}
    outputs = []
    for prompt, limit in zip(prompts, limits):
        text = list(prompt)
        for _ in range(limit): text.append(follow[text[-1]][len(text) % len(follow[text[-1]])])
        text = text[len(prompt):]
        ends = [b for a in range(limit) for b in range(a + 1, min(limit, a + 8) + 1) if tuple(text[a:b]) in stops]
        outputs.append(text[:min(ends, default=limit)])
    free, spans = [0] * slots, []  # when each slot is free again; the calls each request takes part in
    for out in outputs:
        if out:
            k = free.index(min(free))
            spans.append((free[k], free[k] + len(out)))
            free[k] += len(out)
    return outputs + [[sum(a <= call < b for a, b in spans) for call in range(max(free))]]


def case(id, hidden, follow, prompts, limits, slots, stop_token, stop_sequences, explanation=None):
    tokens = range(len(follow))
    assert 1 <= len(follow) <= 100 and all(row and all(t in tokens for t in row) for row in follow), id
    assert 1 <= len(prompts) == len(limits) <= 1000 and all(1 <= len(p) <= 50 and all(t in tokens for t in p) for p in prompts), id
    assert all(0 <= x <= 200 for x in limits) and sum(limits) <= 20000 and 1 <= slots <= 64 and stop_token in tokens, id
    assert len(stop_sequences) <= 10 and all(1 <= len(s) <= 8 and all(t in tokens for t in s) for s in stop_sequences), id
    args = [follow, prompts, limits, slots, stop_token, stop_sequences]
    got = scope["DecodeLoopCheck"]().serve(*args)
    assert got == brute(*args), id
    t = {"id": id, "hidden": hidden, "ctorArgs": [], "calls": [{"method": "serve", "args": args}], "expected": [got]}
    if explanation: t["explanation"] = explanation
    return t


def rand(rng, vocab, n, prompt, limit, slots, stops, longest, zero=0.1):
    """Token vocab - 1 is the stop token. `zero`: share of requests with limit 0."""
    follow = [[rng.randrange(vocab) for _ in range(rng.randint(1, 7))] for _ in range(vocab)]
    prompts = [[rng.randrange(vocab) for _ in range(rng.randint(1, prompt))] for _ in range(n)]
    limits = [0 if rng.random() < zero else rng.randint(1, limit) for _ in range(n)]
    return follow, prompts, limits, slots, vocab - 1, [[rng.randrange(vocab) for _ in range(rng.randint(2, longest))] for _ in range(stops)]


ring = [[1], [2], [3], [4], [0]]  # 0, 1, 2, 3, 4, 0, 1, ...
rng = random.Random(66)
tests = [
    case("s1", False, [[1], [2], [3], [0]], [[0], [2], [1]], [5, 5, 1], 2, 3, [],
         "Request 2 takes the slot of request 1 for the second call. In the third call only request 0 is left. The last list holds the batch sizes 2, 2 and 1."),
    case("s2", False, ring + [[5]], [[0, 1], [3], [0]], [6, 0, 3], 1, 5, [[1, 2], [4, 0]],
         "Request 0 writes 2, 3, 4, 0 and stops at the sequence 4, 0. The 1 in front of its first 2 belongs to the prompt. Request 1 may not write anything. Request 2 stops after 1, 2. With one slot there are 4 + 2 calls of size 1."),
    case("s3", False, [[1, 2], [0], [1]], [[0], [0, 0], [2]], [3, 2, 2], 3, 2, [],
         "After token 0 comes 1 if the sequence has an even length and 2 if it is odd. Request 0 writes the stop token 2 at once, request 1 writes 1 and 0, and request 2 writes 1 and 0."),
    case("h-all-zero", True, ring, [[0], [1, 2], [3]], [0, 0, 0], 2, 4, []),
    case("h-zeros-in-a-row", True, ring, [[0]] * 9, [2, 0, 0, 0, 1, 0, 0, 3, 0], 2, 4, []),
    case("h-fewer-than-slots", True, ring, [[0], [1]], [3, 7], 64, 0, []),
    case("h-stop-in-prompt", True, ring + [[5]], [[4], [3, 4], [2, 3, 4, 0]], [7, 7, 7], 2, 5, [[4, 0], [3, 4, 0, 1]]),
    case("h-stop-longer-than-output", True, ring, [[0], [1]], [2, 4], 1, 0, [[0, 1, 2, 3], [1, 2, 3, 4], [2, 3, 4, 0]]),
    case("h-stop-overlaps-itself", True, [[0, 0, 0, 1], [0], [2]], [[0], [0, 0], [1], [0, 0, 0]], [9, 9, 9, 9], 2, 2, [[0, 0, 1, 0, 0], [0, 1, 0, 0, 0]]),
    case("h-stop-at-limit", True, ring, [[0], [0], [0]], [3, 3, 3], 2, 3, [[2, 3], [1, 2, 3]]),
    case("h-long-one-holds-slot", True, [[1], [0], [2]], [[0]] * 12, [30] + [2] * 11, 3, 2, []),
]
for i, a in enumerate([(4, 8, 3, 8, 2, 1, 3), (8, 25, 5, 20, 4, 2, 2), (12, 60, 8, 40, 7, 4, 3), (30, 100, 20, 60, 16, 10, 2), (6, 150, 4, 30, 64, 3, 5), (20, 40, 50, 100, 5, 6, 8, 0.5)]):
    tests.append(case(f"h-rand-{i}", True, *rand(rng, *a)))
# The stop token is never written here, so most requests run up to their limits.
follow, prompts, limits, slots, stop, stops = rand(rng, 100, 180, 30, 200, 24, 10, 3, 0.05)
tests.append(case("h-large", True, [[t % 99 for t in row] for row in follow], prompts, limits, slots, stop, stops))
(here / "tests.json").write_text(json.dumps(tests, separators=(",", ":")) + "\n")
print(len(tests), "tests")
