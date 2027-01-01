class Solution:
    def countVisible(self, heights: list[int]) -> list[int]:
        # (height, last position with it, fans in the stack up to here), heights strictly decreasing.
        # The first entry stands for "nobody is taller".
        stack = [(float("inf"), -1, 0)]
        seen = []
        for i, h in enumerate(heights):
            while stack[-1][0] < h:
                stack.pop()
            upto = 0
            if stack[-1][0] == h:
                upto = stack.pop()[2]
            _, taller, beyond = stack[-1]
            seen.append(i - taller - 1 + beyond)
            stack.append((h, i, (upto or beyond) + 1))
        return seen
