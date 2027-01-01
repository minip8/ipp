class Solution:
    def leastWalking(self, tickets: list[int]) -> int:
        order = sorted(range(len(tickets)), key=lambda i: tickets[i])  # stable: equal tickets keep their order
        return sum(abs(i - hook) for hook, i in enumerate(order))
