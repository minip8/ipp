from operator import mul


class WindowAttention:
    def __init__(self, window: int, heads: int, kvHeads: int, width: int):
        self.window, self.heads, self.width = window, heads, width
        self.sharing = heads // kvHeads  # query heads for each key-value head
        # keys[g][slot] is the key of head g for the token in this slot. Token number t is in slot t % window.
        self.keys = [[None] * window for _ in range(kvHeads)]
        self.values = [[None] * window for _ in range(kvHeads)]
        self.count = 0

    def prefill(self, q: list[list[int]], k: list[list[int]], v: list[list[int]]) -> list[list[int]]:
        return [self.step(*token) for token in zip(q, k, v)]

    def step(self, q: list[int], k: list[int], v: list[int]) -> list[int]:
        w = self.width
        slot = self.count % self.window
        for g in range(len(self.keys)):
            self.keys[g][slot] = k[g * w:(g + 1) * w]
            self.values[g][slot] = v[g * w:(g + 1) * w]
        self.count += 1
        used = min(self.count, self.window)
        out = []
        for h in range(self.heads):
            query = q[h * w:(h + 1) * w]
            g = h // self.sharing
            values = self.values[g]
            total = [0] * w
            # The sum does not depend on the order of the tokens, so the slots can be read from 0.
            for t in range(used):
                weight = sum(map(mul, query, self.keys[g][t]))
                if weight > 0:
                    total = [a + weight * b for a, b in zip(total, values[t])]
            out += total
        return out
