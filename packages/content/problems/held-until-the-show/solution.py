from collections import defaultdict


class Solution:
    def heldBack(self, channels: list[str], amounts: list[int], ruleChannels: list[str],
                 rules: list[list[int]], fallback: list[int]) -> int:
        totals = defaultdict(int)
        for channel, amount in zip(channels, amounts):
            totals[channel] += amount
        rule_of = dict(zip(ruleChannels, rules))

        held = 0
        for channel, total in totals.items():
            rate, cap = rule_of.get(channel, fallback)
            held += min(total * rate // 10000, cap)
        return held
