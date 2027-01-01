RANKS = "23456789TJQKA"
SUITS = "CDHS"
POINTS = {"5": 5, "T": 10, "K": 10}


def order(card: str) -> tuple[int, int]:
    return SUITS.index(card[1]), RANKS.index(card[0])


class CardTable:
    def __init__(self, deck: list[str]):
        self.hands = [sorted(deck[p::4], key=order) for p in range(4)]
        self.trick = []  # (card, player) in the order played
        self.turn = 0
        self.points = [0] * 4

    def _allowed(self, player: int, card: str) -> bool:
        if not self.trick:
            return True
        led = self.trick[0][0][1]
        return card[1] == led or all(c[1] != led for c in self.hands[player])

    def _put_down(self, card: str) -> None:
        self.hands[self.turn].remove(card)
        self.trick.append((card, self.turn))
        self.turn = (self.turn + 1) % 4
        if len(self.trick) == 4:
            led = self.trick[0][0][1]
            _, self.turn = max((t for t in self.trick if t[0][1] == led), key=lambda t: order(t[0]))
            self.points[self.turn] += sum(POINTS.get(card[0], 0) for card, _ in self.trick)
            self.trick = []

    def hand(self, player: int) -> list[str]:
        return list(self.hands[player])

    def play(self, player: int, card: str) -> int:
        if player != self.turn or card not in self.hands[player] or not self._allowed(player, card):
            return -1
        self._put_down(card)
        return self.turn

    def autoPlay(self, turns: int) -> int:
        for _ in range(turns):
            hand = self.hands[self.turn]
            if not hand:
                break
            self._put_down(next(c for c in hand if self._allowed(self.turn, c)))
        return self.turn

    def scores(self) -> list[int]:
        return list(self.points)

    def winner(self) -> int:
        return self.points.index(max(self.points))
