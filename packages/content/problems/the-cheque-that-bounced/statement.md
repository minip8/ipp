At a school book fair, families bring used books and a helper sells them. Everybody pays by cheque. In the evening some cheques turn out to be worthless, and the day has to be put right.

**`trade(log)`** runs the day. `log` holds one row `[type, title, amount]` per event, in the order in which they happened:

- `[0, title, price]`: somebody **brings** one copy of `title`, for sale at `price`. Copies are numbered from 0 in the order in which they are brought.
- `[1, title, limit]`: somebody **asks** for one copy of `title` and pays at most `limit`. They get the cheapest unsold copy of this title that is there at that moment, if its price is at most `limit`, and pay its price. Of equally cheap copies they get the one brought first. Otherwise they get nothing. Buyers are numbered from 0 in the order in which they ask.

Return one number per buyer: the number of the copy they got, or `-1`.

**`repair(bounced)`** is called once, after `trade`. `bounced` lists the buyers whose cheque was worthless, in increasing order. Each of them had got a copy. Go through all buyers again in order, with a pile of **returned** copies that is empty at first:

- A buyer in `bounced` loses their copy. It goes on the pile.
- A buyer who holds a copy looks for the cheapest copy of the same title on the pile. If it costs **strictly less** than theirs, they take it, put their own copy on the pile, and are refunded the difference.
- A buyer who got nothing looks for the cheapest copy of the title they wanted on the pile. If its price is at most their `limit`, they take it and are charged its price.

Return one row `[buyer, amount]` per refund or charge, in the order of the buyers. `amount` is **negative for a refund** and positive for a charge. The bounced buyers get no row.

**Example**

```
trade([[0,7,10], [0,7,14], [0,7,19],
       [1,7,15], [1,7,15], [1,7,30], [1,7,20]])  -> [0, 1, 2, -1]
repair([0])                                      -> [[1, -4], [2, -5], [3, 19]]
```

Buyer 0 returns copy 0, which costs 10. Buyer 1 swaps the copy for 14 against it and gets 4 back. Buyer 2 swaps the copy for 19 against the one for 14 and gets 5 back. Buyer 3 got nothing during the day and now pays 19.

**Constraints**

- `1 <= log.length <= 10^5`
- `0 <= title <= 10^9`, `1 <= price, limit <= 10^9`
- `trade` is called once, then `repair` once. `bounced` may be empty.
