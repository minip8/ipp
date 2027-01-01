import heapq


class Solution:
    def setList(self, wishes: list[list[str]]) -> list[str]:
        after = {song: [] for wish in wishes for song in wish}
        before = dict.fromkeys(after, 0)
        for wish in wishes:
            for first, second in zip(wish, wish[1:]):
                after[first].append(second)
                before[second] += 1
        free = [song for song, count in before.items() if count == 0]
        heapq.heapify(free)
        order = []
        while free:
            song = heapq.heappop(free)
            order.append(song)
            for other in after[song]:
                before[other] -= 1
                if before[other] == 0:
                    heapq.heappush(free, other)
        return order if len(order) == len(after) else []
