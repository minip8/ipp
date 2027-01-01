class Solution:
    def totalEcho(self, tune: str) -> int:
        n = len(tune)
        echo = [0] * n
        echo[0] = n
        left = right = 0  # tune[left:right] matches the opening and reaches furthest right
        for i in range(1, n):
            k = 0
            if i < right:
                k = min(right - i, echo[i - left])
            while i + k < n and tune[k] == tune[i + k]:
                k += 1
            echo[i] = k
            if i + k > right:
                left, right = i, i + k
        return sum(echo)
