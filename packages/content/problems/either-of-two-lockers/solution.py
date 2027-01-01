class Solution:
    def everyoneGetsOne(self, lockers: int, wishes: list[list[int]]) -> bool:
        parent = list(range(lockers))
        spare = [1] * lockers  # per root: lockers minus members of the component

        def find(x):
            while parent[x] != x:
                parent[x] = x = parent[parent[x]]
            return x

        for a, b in wishes:
            a, b = find(a), find(b)
            if a != b:
                parent[a] = b
                spare[b] += spare[a]
            spare[b] -= 1
            if spare[b] < 0:
                return False
        return True
