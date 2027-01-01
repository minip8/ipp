class Solution:
    def lettersOff(self, sign: str, k: int) -> int:
        n = len(sign)
        # off[r]: fewest letters to switch off in sign[l..r], for the current l
        off = [0] * n
        for l in range(n - 2, -1, -1):
            first = sign[l]
            inner = left = 0  # answers for l+1..r-1 and for l..r-1
            for r in range(l + 1, n):
                below = off[r]
                if sign[r] == first:
                    left = inner
                else:
                    left = (left if left < below else below) + 1
                off[r] = left
                inner = below
        return off[n - 1] if off[n - 1] <= k else -1
