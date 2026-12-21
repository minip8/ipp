import heapq


class Solution:
    def backlogSize(self, orders: list[list[int]]) -> int:
        buys: list[list[int]] = []   # max-heap of [-price, amount]
        sells: list[list[int]] = []  # min-heap of [price, amount]
        for price, amount, kind in orders:
            if kind == 0:
                while amount and sells and sells[0][0] <= price:
                    traded = min(amount, sells[0][1])
                    amount -= traded
                    sells[0][1] -= traded
                    if sells[0][1] == 0:
                        heapq.heappop(sells)
                if amount:
                    heapq.heappush(buys, [-price, amount])
            else:
                while amount and buys and -buys[0][0] >= price:
                    traded = min(amount, buys[0][1])
                    amount -= traded
                    buys[0][1] -= traded
                    if buys[0][1] == 0:
                        heapq.heappop(buys)
                if amount:
                    heapq.heappush(sells, [price, amount])
        return (sum(a for _, a in buys) + sum(a for _, a in sells)) % (10**9 + 7)
