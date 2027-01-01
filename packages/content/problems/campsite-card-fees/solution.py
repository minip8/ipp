class Solution:
    def feesPerCamp(self, payments: str, rates: str, currencies: str, lostFee: int) -> list[str]:
        rate_of = {}  # (country, method) -> (points, fixed)
        for country, method, points, fixed in self.rows(rates):
            rate_of[country, method] = int(points), int(fixed)
        worth = {currency: int(rate) for currency, rate in self.rows(currencies)}

        def stay_fee(amount, currency, country, method):
            for key in (country, method), (country, "*"), ("*", method), ("*", "*"):
                if key in rate_of:
                    points, fixed = rate_of[key]
                    break
            unit = 10**8
            return (amount * worth[currency] * points + unit // 2) // unit + fixed

        owed = {}
        for camp, event, amount, currency, country, method in self.rows(payments):
            fee = 0
            if event == "stay":
                fee = stay_fee(int(amount), currency, country, method)
            elif event == "lost":
                fee = lostFee
            owed[camp] = owed.get(camp, 0) + fee
        return [f"{camp},{owed[camp]}" for camp in sorted(owed)]

    @staticmethod
    def rows(csv: str) -> list[list[str]]:
        return [line.split(",") for line in csv.split("\n")[1:]]
