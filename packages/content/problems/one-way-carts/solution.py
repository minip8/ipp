class Solution:
    def canReach(self, before: str, after: str) -> bool:
        n = len(before)
        i = j = 0
        while True:
            while i < n and before[i] == ".":
                i += 1
            while j < n and after[j] == ".":
                j += 1
            if i == n or j == n:
                return i == j
            if before[i] != after[j]:
                return False
            if before[i] == "L" and i < j or before[i] == "R" and i > j:
                return False
            i += 1
            j += 1
