class Solution:
    def findDeals(self, cost: list[int], cash: list[int], contents: list[list[int]]) -> list[list[int]]:
        n = len(cost)
        holders = [[] for _ in range(n)]  # part -> (hamper, count)
        open_parts = [0] * n  # parts whose sums are not known yet
        for hamper, part, count in contents:
            holders[part].append((hamper, count))
            open_parts[hamper] += 1

        # What all single items inside cost and bring, one by one.
        is_hamper = [k > 0 for k in open_parts]
        buy = [0 if h else c for h, c in zip(is_hamper, cost)]
        sell = [0 if h else c for h, c in zip(is_hamper, cash)]
        order = [g for g in range(n) if not is_hamper[g]]
        for part in order:  # grows while we walk through it
            for hamper, count in holders[part]:
                buy[hamper] += count * buy[part]
                sell[hamper] += count * sell[part]
                open_parts[hamper] -= 1
                if open_parts[hamper] == 0:
                    order.append(hamper)

        deals = []
        for h in range(n):
            if is_hamper[h]:
                if sell[h] > cost[h]:
                    deals.append([h, 0, sell[h] - cost[h]])
                if cash[h] > buy[h]:
                    deals.append([h, 1, cash[h] - buy[h]])
        return deals
