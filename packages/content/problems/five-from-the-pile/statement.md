You are given a pile of different playing cards. Choose the five that make the **strongest hand**, and return the name of the hand followed by its five cards.

A card is its rank, `2` to `10`, `J`, `Q`, `K` or `A`, followed by its suit: `S`, `H`, `D` or `C`. So `"10H"` is the ten of hearts. The ace is the highest rank.

These are the hands, from strongest to weakest. The cards of a hand are always written in the order given here; cards of the same rank are written in the suit order `S`, `H`, `D`, `C`.

| Name | The five cards | Written |
|---|---|---|
| `straight flush` | a straight in one suit | from high to low |
| `four of a kind` | four of one rank, and another card | the four, the other |
| `full house` | three of one rank and two of another | the three, the two |
| `flush` | five cards of one suit | from high to low |
| `straight` | five ranks in a row | from high to low |
| `three of a kind` | three of one rank, and two other cards | the three, the others from high to low |
| `two pairs` | two of one rank, two of another, and another card | the higher pair, the lower pair, the other |
| `pair` | two of one rank, and three other cards | the pair, the others from high to low |
| `high card` | anything else | from high to low |

In a straight the ace can also stand below the `2`: `5 4 3 2 A`. It is then the lowest card and is written last. A straight cannot go around the ace, so `2 A K Q J` is not one.

If several choices give the same strongest name, compare them **as written**:

1. by the **ranks**, from the first card to the last: at the first difference, the higher rank wins;
2. if all five ranks are equal, by the **suits**, from the first card to the last: at the first difference, the suit that comes first in `S`, `H`, `D`, `C` wins.

**Example**

```
pile   = ["9D", "KH", "9S", "4C", "KC", "4S", "JD"]
answer = ["two pairs", "KH", "KC", "9S", "9D", "JD"]
```

There are three pairs in the pile. The kings and nines are the highest two, and the jack is the highest card left.

**Constraints**

- `5 <= pile.length <= 52`, all cards are different
