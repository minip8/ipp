class Solution:
    def hide(self, parent: list[int], visible: list[int], index: int) -> list[int]:
        state = visible[:]  # 0 hidden, 1 not decided yet, 2 stays
        state[index] = 0
        for start in range(len(parent)):
            i = start
            while i != -1 and state[i] == 1:
                i = parent[i]
            verdict = 2 if i == -1 else state[i]
            i = start
            while i != -1 and state[i] == 1:
                state[i] = verdict
                i = parent[i]
        return [1 if s else 0 for s in state]
