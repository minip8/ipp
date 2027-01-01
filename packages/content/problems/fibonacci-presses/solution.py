class Solution:
    def fewestPresses(self, x: int) -> int:
        a, b = 0, 1  # neighbouring Fibonacci numbers with a <= x
        while b < x:
            a, b = b, a + b
        return min(x - a, b - x)
