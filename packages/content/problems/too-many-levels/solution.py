class Solution:
    def fewestRemovals(self, parent: list[int], k: int) -> int:
        n = len(parent)
        left = [0] * n  # children whose height is not known yet
        for p in parent[1:]:
            left[p] += 1
        height = [1] * n
        ready = [i for i in range(1, n) if left[i] == 0]
        removed = 0
        while ready:
            v = ready.pop()
            if height[v] > k:
                removed += 1
            p = parent[v]
            height[p] = max(height[p], height[v] + 1)
            left[p] -= 1
            if left[p] == 0 and p != 0:
                ready.append(p)
        return removed
