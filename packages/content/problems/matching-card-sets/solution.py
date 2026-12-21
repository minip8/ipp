class Solution:
    ATTRIBUTES = [("1", "2", "3"), ("red", "green", "purple"), ("solid", "striped", "empty"),
                  ("diamond", "oval", "squiggle")]

    def countSets(self, cards: list[str]) -> int:
        # word -> its contribution to the card's base-3 code (attribute a is digit a)
        value = {name: v * 3**a for a, names in enumerate(self.ATTRIBUTES) for v, name in enumerate(names)}
        cnt = [0] * 81
        for card in cards:
            cnt[sum(value[w] for w in card.split(" "))] += 1

        def complete(a: int, b: int) -> int:
            """The code of the card completing a and b: per attribute, (-x - y) mod 3."""
            c, place = 0, 1
            for _ in range(4):
                c += (-(a % 3) - (b % 3)) % 3 * place
                a //= 3; b //= 3; place *= 3
            return c

        total = sum(c * (c - 1) * (c - 2) // 6 for c in cnt)  # three copies of one card
        for a in range(81):
            for b in range(a + 1, 81):
                c = complete(a, b)
                if c > b:
                    total += cnt[a] * cnt[b] * cnt[c]
        return total
