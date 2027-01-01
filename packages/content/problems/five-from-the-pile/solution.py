class Solution:
    def bestFive(self, pile: list[str]) -> list[str]:
        ranks = {name: value for value, name in enumerate("2 3 4 5 6 7 8 9 10 J Q K A".split(), 2)}
        cards = sorted(pile, key=lambda c: (-ranks[c[:-1]], "SHDC".index(c[-1])))
        rank = lambda card: ranks[card[:-1]]

        by_suit = {suit: [c for c in cards if c[-1] == suit] for suit in "SHDC"}
        by_rank = {}  # from high to low, since the cards are sorted
        for c in cards:
            by_rank.setdefault(rank(c), []).append(c)

        def straight(options):
            """The highest straight among these cards, which are in written order."""
            first = {}
            for c in options:
                first.setdefault(rank(c), c)
            if 14 in first:
                first[1] = first[14]
            for high in range(14, 4, -1):
                run = [first.get(r) for r in range(high, high - 5, -1)]
                if all(run):
                    return run
            return None

        def others(count, *used):
            return [c for c in cards if rank(c) not in used][:count]

        runs = [run for suit in "SHDC" if (run := straight(by_suit[suit]))]
        if runs:
            return ["straight flush"] + max(runs, key=lambda run: rank(run[0]))

        four = [r for r, group in by_rank.items() if len(group) == 4]
        if four:
            return ["four of a kind"] + by_rank[four[0]] + others(1, four[0])

        three = [r for r, group in by_rank.items() if len(group) == 3]
        two = [r for r, group in by_rank.items() if len(group) >= 2]
        if three and len(two) > 1:
            pair = next(r for r in two if r != three[0])
            return ["full house"] + by_rank[three[0]] + by_rank[pair][:2]

        flushes = [group[:5] for group in by_suit.values() if len(group) >= 5]
        if flushes:
            return ["flush"] + max(flushes, key=lambda hand: [rank(c) for c in hand])

        run = straight(cards)
        if run:
            return ["straight"] + run
        if three:
            return ["three of a kind"] + by_rank[three[0]] + others(2, three[0])
        if len(two) > 1:
            return ["two pairs"] + by_rank[two[0]] + by_rank[two[1]] + others(1, two[0], two[1])
        if two:
            return ["pair"] + by_rank[two[0]] + others(3, two[0])
        return ["high card"] + cards[:5]
