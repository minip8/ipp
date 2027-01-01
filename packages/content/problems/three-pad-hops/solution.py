class Solution:
    def mostFlies(self, pond: str) -> int:
        frog_seen = [False] * 3  # for each remainder of the pad number
        flies = 0
        for i, pad in enumerate(pond):
            if pad == "F":
                frog_seen[i % 3] = True
            elif pad == "*" and frog_seen[i % 3]:
                flies += 1
        return flies
