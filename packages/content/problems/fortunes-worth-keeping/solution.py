import heapq


class Solution:
    def bestFortunes(self, cost: list[list[int]], start: int, end: int, width: int, rounds: int) -> list[list[int]]:
        drafts = [(0, [start])]  # always in order of their words, so an index can stand for the text in a tie
        finished = []
        for _ in range(rounds):
            options = [
                (total + step, i, word)
                for i, (total, text) in enumerate(drafts)
                for word, step in enumerate(cost[text[-1]])
                if step >= 0
            ]
            kept = heapq.nsmallest(width, options)
            kept.sort(key=lambda option: option[1:])
            extended = [(total, drafts[i][1] + [word]) for total, i, word in kept]
            finished += [e for e in extended if e[1][-1] == end]
            drafts = [e for e in extended if e[1][-1] != end]
            if not drafts:
                break
        return [[total] + text for total, text in heapq.nsmallest(width, finished)]
