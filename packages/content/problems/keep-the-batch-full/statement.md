A language model writes text one **token** (a small integer) at a time. Calling it is slow, but one call can serve several requests at once. Write the loop that answers a queue of requests and keeps the calls as full as possible.

Implement `serve(nextTokens, prompts, limits, slots, stopToken, stopSequences)`.

- `nextTokens(batch)` calls the model. `batch` is a list of token sequences, each of them the prompt of one request followed by all tokens written for it so far. It returns a list with the next token of each sequence, in the order of the batch.
- Request `i` has the prompt `prompts[i]` and may get at most `limits[i]` tokens.
- There are `slots` slots. Each holds one request at a time, from the request's first call until it is finished.

**Filling the slots.** Before every call, each free slot takes the next waiting request, in the order of `prompts`, until no slot is free or nobody is waiting. Every call contains **all** requests that are in a slot. A request with limit `0` is finished from the start: it never takes a slot and its output is empty.

**Finishing.** Each new token is added to the output of its request. The request is then finished if at least one of these is true:

- its output has `limits[i]` tokens,
- the new token is `stopToken`,
- its output **ends with** one of the `stopSequences`. Only the output counts: a stop sequence that begins in the prompt does not stop anything.

The stop token or stop sequence stays in the output.

Return the outputs, one list per request, in the order of `prompts`. Calling the model with an empty batch, with more than `slots` sequences or with an empty sequence stops the test with an error.

**How the tests work.** The model is a table `follow`: after a sequence of length `L` that ends in token `t`, the next token is `follow[t][L % follow[t].length]`. Your function does not get the table. To check how the slots were used, the test adds **one more list** to the outputs you return: the number of sequences in each call, in the order of the calls.

**Example**

```
follow  = [[1], [2], [3], [0]]        0 is followed by 1, 1 by 2, 2 by 3, 3 by 0
prompts = [[0], [2], [1]]
limits  = [5, 5, 1]
slots = 2, stopToken = 3, stopSequences = []
```

| call | batch | new tokens | finished |
|---|---|---|---|
| 1 | `[0]`, `[2]` | 1, 3 | request 1 (stop token) |
| 2 | `[0, 1]`, `[1]` | 2, 2 | request 2 (limit) |
| 3 | `[0, 1, 2]` | 3 | request 0 (stop token) |

Your function returns `[[1, 2, 3], [3], [2]]`. The result of the test is `[[1, 2, 3], [3], [2], [2, 2, 1]]`.

**Constraints**

- `1 <= prompts.length == limits.length <= 1000`, `1 <= prompts[i].length <= 50`
- `0 <= limits[i] <= 200`, and the limits add up to at most `20000`
- `1 <= slots <= 64`
- There are at most 100 different tokens, numbered from `0`. `stopToken` is one of them.
- `0 <= stopSequences.length <= 10`, and each has 1 to 8 tokens.
