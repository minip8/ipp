class Solution:
    def survey(self, left: list[int], right: list[int]) -> list[list[int]]:
        rows = []
        stack = [(0, 0)]
        while stack:
            chamber, depth = stack.pop()
            rows.append([chamber, depth, 1])
            if right[chamber] != -1:
                stack.append((right[chamber], depth + 1))
            if left[chamber] != -1:
                stack.append((left[chamber], depth + 1))

        # One extra place at the end, so that index -1 (no passage) means height 0 and even.
        height = [0] * (len(left) + 1)
        even = [1] * (len(left) + 1)
        for row in reversed(rows):
            chamber = row[0]
            a, b = left[chamber], right[chamber]
            height[chamber] = max(height[a], height[b]) + 1
            even[chamber] = row[2] = int(even[a] and even[b] and abs(height[a] - height[b]) <= 1)
        return rows
