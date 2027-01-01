Every entry of `hands` is a poker hand of five different cards. Return the indices of all hands that **no other hand beats**, in ascending order. If several hands are equally good, all of them are in the answer.

A card is two characters, its rank and its suit. The ranks from low to high are `2 3 4 5 6 7 8 9 T J Q K A` (`T` is the ten), and the suits are `C D H S`. The cards of a hand come in any order. The hands come from different games, so the same card may appear in several of them.

**Kinds of hand**, from best to worst. A hand counts as the best kind that fits.

| Kind | Cards |
|---|---|
| straight flush | a straight in one suit |
| four of a kind | four cards of one rank |
| full house | three of one rank and two of another |
| flush | five cards of one suit |
| straight | five ranks in a row |
| three of a kind | three cards of one rank |
| two pairs | two of one rank and two of another |
| one pair | two cards of one rank |
| high card | anything else |

In a straight the ace is either the highest card (`T J Q K A`) or the lowest (`A 2 3 4 5`). It cannot be in the middle: `Q K A 2 3` is not a straight.

**Hands of the same kind**

- Two straights, or two straight flushes, are compared by their highest card. In `A 2 3 4 5` that is the **five**.
- Otherwise, compare the ranks that occur most often in the hand first. Among ranks that occur equally often, compare the higher one first. The first difference decides. So two full houses are compared by their three, then by their two; two hands with one pair by the pair, then by the other three cards from high to low.
- Suits never decide. Hands that do not differ under these rules are equally good.

**Example**

```
hands = [["9H", "9C", "4D", "4S", "KD"],
         ["QS", "9D", "9S", "4C", "4H"],
         ["KC", "4C", "9S", "4H", "9D"],
         ["AD", "AC", "KS", "QS", "JS"]]
answer = [0, 2]
```

The first three hands have two pairs, nines and fours, which beats the single pair of aces. Their fifth cards are a king, a queen and a king.

**Constraints**

- `1 <= hands.length <= 1000`
- Every hand has five different cards.
