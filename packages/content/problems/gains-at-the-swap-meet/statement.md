Ines trades collector's cards at a swap meet. Every kind of card has a going price, in cents, that everybody uses, and it changes during the day. An assistant writes down what happens, one line at a time:

| line | meaning |
|---|---|
| `in <card> <count>` | Ines buys `count` cards of this kind at the going price |
| `out <card> <count>` | Ines sells `count` cards of this kind at the going price |
| `shift <card> <change>` | the going price of this card changes by `change` cents, up or down |
| `tell` | Ines asks for her gain so far |

Ines may sell cards she does not have. She then **owes** them, and her number of that card is negative.

Her **gain** is the money she has received minus the money she has paid, plus the value of all cards she holds at their going prices, minus the value of all cards she owes at their going prices. Before the first line she holds nothing and owes nothing.

The assistant forgot to write down the prices at the start of the day. They do not matter: the gain is the same whatever they were.

Return the gain at every `tell`, in order. It is negative if Ines has lost money.

**Example**

```
log = ["in fox 10", "shift fox 3", "tell", "out fox 4", "shift fox -5", "shift hen 8", "tell", "tell"]
answer = [30, 0, 0]
```

- First `tell`: ten foxes were bought and each is worth 3 cents more.
- Then four foxes are sold, and the price drops by 5. Suppose a fox cost 100 at the start. Ines paid 1000, received 4 * 103 = 412, and holds six foxes at 98, worth 588. That is 412 - 1000 + 588 = 0. The new price of hens changes nothing, as she has none.

**Constraints**

- `1 <= log.length <= 10^5`
- A card's name has 1 to 10 lowercase letters. The parts of a line are separated by one space.
- `1 <= count <= 1000`, `-1000 <= change <= 1000`
- No price ever goes below zero.
