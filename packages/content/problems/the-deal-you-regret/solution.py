class Solution:
    def worstDeals(self, commands: list[list[int]]) -> list[int]:
        value = {}
        bought = {}  # coin -> (highest price, index of the latest such deal)
        sold = {}  # coin -> (lowest price, index of the latest such deal)
        answers = []
        for i, command in enumerate(commands):
            kind, coin = command[0], command[1]
            if kind == 1:
                value[coin] = command[2]
            elif kind == 2:
                price = command[2]
                if command[3] > 0:
                    if coin not in bought or price >= bought[coin][0]:
                        bought[coin] = (price, i)
                elif coin not in sold or price <= sold[coin][0]:
                    sold[coin] = (price, i)
            else:
                worst = (0, -1)
                if coin in value:
                    now = value[coin]
                    if coin in bought and bought[coin][0] > now:
                        worst = (bought[coin][0] - now, bought[coin][1])
                    if coin in sold and sold[coin][0] < now:
                        worst = max(worst, (now - sold[coin][0], sold[coin][1]))
                answers.append(worst[1])
        return answers
