Build the table for a card game with four players, numbered 0 to 3 in the order they sit.

A card is two characters, its rank and its suit. The ranks from low to high are `2 3 4 5 6 7 8 9 T J Q K A` (`T` is the ten), and the suits are `C D H S`. So `"TH"` is the ten of hearts.

**The rules**

- The deck is dealt one card at a time: the first card to player 0, the next to player 1, and so on around the table until no cards are left.
- The game is played in **tricks**. One player leads with any card, then the other three play one card each in seat order, with player 0 after player 3. Player 0 leads the first trick.
- A player who holds a card of the suit that was **led** must play that suit. A player who holds none may play any card.
- The highest card of the led suit wins the trick. Its player collects the four cards and leads the next trick.
- Every collected five is worth 5 points, and every ten or king 10 points. Other cards are worth nothing.

**The class**

- `CardTable(deck)` deals the cards in the given order.
- `hand(player)` returns the cards the player still holds, sorted by suit in the order `C D H S`, and within a suit from low to high.
- `play(player, card)` plays a card. If it is not that player's turn, the player does not hold the card, or the card breaks the rule about the led suit, nothing changes and the answer is `-1`. Otherwise it returns the player whose turn is next, which after the fourth card of a trick is the winner of that trick, even if no cards are left.
- `autoPlay(turns)` plays the next `turns` turns by itself, or fewer if the cards run out. On each turn the player uses the first card in the order of `hand` that the rules allow. It returns the player whose turn is next, as `play` does.
- `scores()` returns the points collected so far by players 0 to 3.
- `winner()` returns the player with the most points so far. If several are equal, it is the one with the lowest number.

**Example**

```
CardTable(["5H", "9H", "AH", "3D", "KC", "TC", "2C", "TH"])
hand(3)        -> ["3D", "TH"]
play(0, "5H")  -> 1
play(1, "TC")  -> -1    player 1 holds the 9 of hearts
play(1, "9H")  -> 2
play(2, "AH")  -> 3
play(3, "TH")  -> 2     the ace wins a five and a ten
scores()       -> [0, 0, 15, 0]
autoPlay(4)    -> 0     2C, 3D, KC, TC: the king wins
scores()       -> [20, 0, 15, 0]
winner()       -> 0
```

**Constraints**

- The deck has 4 to 52 different cards, and their number is a multiple of 4.
- `player` is between 0 and 3, `card` is always a valid card, and `1 <= turns <= 52`
- At most `1000` calls
