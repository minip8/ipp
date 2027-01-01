class Solution:
    def coinsHeld(self, prices: list[int], buy: list[int], sell: list[int]) -> list[int]:
        moves = [(b > a) - (b < a) for a, b in zip(prices, prices[1:])]
        bought, sold = self.matches(moves, buy), self.matches(moves, sell)
        held, out = 0, [0]
        for b, s in zip(bought, sold):
            if s and held:
                held -= 1
            if b:
                held += 1
            out.append(held)
        return out

    def matches(self, moves: list[int], pattern: list[int]) -> list[bool]:
        """For each move, whether the pattern ends there (Knuth-Morris-Pratt)."""
        k = len(pattern)
        fail = [0] * k  # longest proper prefix that is also a suffix of pattern[:j + 1]
        have = 0
        for j in range(1, k):
            while have and pattern[j] != pattern[have]:
                have = fail[have - 1]
            if pattern[j] == pattern[have]:
                have += 1
            fail[j] = have

        ends = []
        have = 0
        for move in moves:
            while have and move != pattern[have]:
                have = fail[have - 1]
            if move == pattern[have]:
                have += 1
            ends.append(have == k)
            if have == k:
                have = fail[k - 1]
        return ends
