class Solution:
    def fundValues(self, stocks: list[str], prices: list[int], funds: list[str], holdings: list[list[str]], weights: list[list[int]]) -> list[int]:
        index = {name: i for i, name in enumerate(funds)}
        value = dict(zip(stocks, prices))
        result = [-1] * len(funds)
        held_by = [[] for _ in funds]
        missing = [0] * len(funds)  # holdings without a value so far
        for i, names in enumerate(holdings):
            for name in names:
                if name not in value:
                    missing[i] += 1
                    if name in index:
                        held_by[index[name]].append(i)
        ready = [i for i, count in enumerate(missing) if count == 0]
        while ready:
            i = ready.pop()
            result[i] = sum(w * value[name] for name, w in zip(holdings[i], weights[i])) // 10000
            value[funds[i]] = result[i]
            for outer in held_by[i]:
                missing[outer] -= 1
                if missing[outer] == 0:
                    ready.append(outer)
        return result
