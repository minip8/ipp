In a language model, each new token looks back at earlier tokens. To keep this cheap, a token here looks only at the last `window` tokens, **itself included**. Write this part of the model, with a memory that does not grow.

Every token arrives with three vectors, already computed:

- a **query** for each of the `heads` query heads,
- a **key** and a **value** for each of the `kvHeads` key-value heads. There are fewer of these: `heads` is a multiple of `kvHeads`, and neighbouring query heads share one. With 6 query heads and 2 key-value heads, query heads 0, 1, 2 use key-value head 0, and 3, 4, 5 use head 1.

Each head's vector has `width` numbers. The vectors of a token's heads are stored one after the other, so `q` has `heads * width` numbers, and `k` and `v` have `kvHeads * width`.

**The result of a token.** For query head `h` with key-value head `g`, go over the tokens `t` in the window of the current token:

```
weight(t) = max(0, query of head h  ·  key of head g of token t)
output[h] = sum over t of  weight(t) * (value of head g of token t)
```

The dot is the sum of the products of the `width` pairs, and `output[h]` is a vector of `width` numbers. The result is the outputs of all heads, one after the other. (A real model uses softmax weights. This rule keeps every number whole.)

**The class**

- `WindowAttention(window, heads, kvHeads, width)` starts an empty text.
- `prefill(q, k, v)` takes several tokens at once: `q[i]`, `k[i]` and `v[i]` belong to the `i`-th of them. It returns one result for each.
- `step(q, k, v)` takes one token and returns its result.

Both continue the same text: a token's window can reach back into earlier calls. The tokens of one `prefill` come one after another too, so no token sees a later one. There can be fewer or more of them than `window`.

Between the calls, keep the keys and values of at most `window` tokens, and do not move old ones in memory when a new token arrives.

**Example**

```
WindowAttention(2, 2, 1, 1)
prefill(q = [[1, -1], [2, 1], [1, -3]],
        k = [[2], [-1], [3]],
        v = [[5], [7], [1]])             -> [[10, 0], [20, 10], [3, 21]]
step(q = [1, 1], k = [1], v = [4])       -> [7, 7]
```

The third token sees only the second and itself. Its head 1 has the query -3: the weights are `max(0, -3 * -1) = 3` and `max(0, -3 * 3) = 0`, and the output is `3 * 7 + 0 * 1 = 21`.

**Constraints**

- `1 <= window <= 512`, `1 <= kvHeads <= heads <= 16`, `1 <= width <= 16`
- All numbers in `q`, `k` and `v` are between `-100` and `100`. Results can be larger than 32 bits.
- `prefill` gets at least one token. At most `2000` tokens in one test.
