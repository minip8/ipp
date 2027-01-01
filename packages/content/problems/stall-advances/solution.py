class Solution:
    def payouts(self, sales: list[str], advances: list[str]) -> list[str]:
        totals = {}  # (day, stall, method) -> cents
        for sale in sales:
            stall, method, day, cents = sale.split(",")
            pot = (day, stall, method)
            totals[pot] = totals.get(pot, 0) + int(cents)

        left = dict(totals)
        paid = {pot: [] for pot in totals}  # (id, cents) in the order served
        for advance in advances:
            id, stall, method, day, amount = advance.split(",")
            pot = (day, stall, method)
            if pot not in totals:
                continue
            claim = totals[pot] * int(amount[:-1]) // 100 if amount.endswith("%") else int(amount)
            cents = min(claim, left[pot])
            if cents > 0:
                left[pot] -= cents
                paid[pot].append((id, cents))

        lines = []
        for pot in sorted(totals):
            for payee, cents in [(pot[1], left[pot])] + paid[pot]:
                lines.append(",".join([*pot, payee, str(cents)]))
        return lines
