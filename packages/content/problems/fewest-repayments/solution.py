class Solution:
    def fewestRepayments(self, n: int, loans: list[list[int]]) -> int:
        balance = [0] * n
        for lender, borrower, cents in loans:
            balance[lender] += cents
            balance[borrower] -= cents
        open_ = [b for b in balance if b]
        bits = [1 << i for i in range(len(open_))]
        size = 1 << len(open_)
        total = [0] * size
        groups = [0] * size  # most disjoint groups with sum 0 inside the set
        for people in range(1, size):
            low = people & -people
            total[people] = total[people ^ low] + open_[low.bit_length() - 1]
            best = 0
            for bit in bits:
                if people & bit and groups[people ^ bit] > best:
                    best = groups[people ^ bit]
            groups[people] = best + (total[people] == 0)
        return len(open_) - groups[-1]
