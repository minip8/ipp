class Solution:
    def mostItems(self, prices: list[int], starts: list[int], budgets: list[int]) -> list[int]:
        n = len(prices)
        rank = [0] * n
        for r, i in enumerate(sorted(range(n), key=prices.__getitem__), 1):
            rank[i] = r
        count = [0] * (n + 1)  # Fenwick trees over the price ranks of the stalls added so far
        cost = [0] * (n + 1)
        top = 1 << (n.bit_length() - 1)
        answer = [0] * len(starts)
        added = n
        for j in sorted(range(len(starts)), key=starts.__getitem__, reverse=True):
            while added > starts[j]:
                added -= 1
                r, price = rank[added], prices[added]
                while r <= n:
                    count[r] += 1
                    cost[r] += price
                    r += r & -r
            at, step, left, items = 0, top, budgets[j], 0
            while step:
                to = at + step
                if to <= n and cost[to] <= left:
                    at = to
                    left -= cost[to]
                    items += count[to]
                step >>= 1
            answer[j] = items
        return answer
