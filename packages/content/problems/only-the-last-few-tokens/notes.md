**What this is testing**
Index arithmetic that stays right in every case: a prompt longer than the window, the step that wraps around, query heads that share a key-value head. Then a discussion of memory layout.

**Approaches**
- Store all tokens and use the last `window`: right results, but the memory grows. A good test oracle.
- Expected: a ring of `window` slots for each key-value head. Token number `t` goes to slot `t % window`, so a new token overwrites exactly the one that leaves the window. Only the number of tokens so far is needed, and `min(count, window)` slots are in use.
- The order of the slots does not matter for a sum. Where it does matter (positions, or sending the window elsewhere), read it as two runs: from `count % window` to the end, then from slot 0.
- `prefill` may simply call `step` for each token. Ask what a real one would do: all tokens of the prompt at once, as a matrix product with a mask.

**Common wrong turns**
- `prefill` stores all keys first and computes afterwards. If the prompt is longer than the window, the first tokens find their keys overwritten, and the others see tokens from the future.
- A window of `window` tokens before the current one, plus itself: one too many.
- `h % kvHeads` in place of `h / (heads / kvHeads)`.
- Counting the slot from 0 again in each call.
- Shifting the whole memory by one token for each step.
- 32-bit sums: a result can reach about `8 * 10^9`.

**Hint ladder**
1. A new token arrives and the window is full. Which token is not needed any more, and where is it stored?
2. Can you compute the slot of token `t` from `t` alone?
3. The prompt has three times as many tokens as the window. When you work on its first token, which keys must still be there?

**Follow-ups**
- With softmax, subtract the largest score before taking exponentials. Why? They can overflow otherwise, and the weights do not change.
- Layout: `[head][slot][width]` or `[slot][head][width]`? The first lets one head read its keys in one straight pass. The second writes a new token in one place.
- How do you avoid the two runs? Write each token twice, into a ring of `2 * window` slots. Then every window is one straight piece, for twice the memory.
- Several texts at once, each at its own position: each needs its own count and its own mask for unused slots.
- Keep the first few tokens for ever, and let only the rest go round.
- Store keys and values in 16 or 8 bits. Where does the scale come from, and where do you add up in higher precision?
- Undo the last `n` tokens. When is that impossible with this ring?
