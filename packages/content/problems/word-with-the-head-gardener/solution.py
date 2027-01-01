import heapq


class Solution:
    def fewestBiscuits(self, contacts: list[list[int]]) -> int:
        last = len(contacts) - 1
        cost = {0: 0}
        heap = [(0, 0)]  # (biscuits paid, person)
        while heap:
            paid, person = heapq.heappop(heap)
            if person == last:
                return paid
            if paid > cost[person]:
                continue
            for other in contacts[person]:
                total = paid + ((person - other) ** 2 if person else 0)
                if other not in cost or total < cost[other]:
                    cost[other] = total
                    heapq.heappush(heap, (total, other))
        return -1
