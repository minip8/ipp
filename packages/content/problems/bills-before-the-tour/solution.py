class Solution:
    def balances(self, savings: int, bills: list[list[int]], requests: list[list[int]]) -> list[int]:
        last = max(bill[1] for bill in bills)
        last = max(last, max(request[-1] for request in requests))
        tree = [0] * (last + 1)  # Fenwick tree: amount due per day
        for amount, day in bills:
            tree[day] += amount
        for i in range(1, last + 1):
            above = i + (i & -i)
            if above <= last:
                tree[above] += tree[i]

        current = list(bills)
        answers = []
        for request in requests:
            if len(request) == 1:
                day, left = request[0], savings
                while day:
                    left -= tree[day]
                    day &= day - 1
                answers.append(left)
            else:
                i, amount, day = request
                old, before = current[i]
                current[i] = (amount, day)
                while before <= last:
                    tree[before] -= old
                    before += before & -before
                while day <= last:
                    tree[day] += amount
                    day += day & -day
        return answers
