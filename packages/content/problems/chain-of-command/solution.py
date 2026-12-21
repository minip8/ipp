class Solution:
    def timeToInformAll(self, manager: list[int], informTime: list[int]) -> int:
        n = len(manager)
        children: list[list[int]] = [[] for _ in range(n)]
        head = 0
        for i, m in enumerate(manager):
            if m == -1:
                head = i
            else:
                children[m].append(i)
        best = 0
        stack = [(head, 0)]  # iterative: the chain can be 10^5 deep
        while stack:
            node, t = stack.pop()
            best = max(best, t)
            for child in children[node]:
                stack.append((child, t + informTime[node]))
        return best
