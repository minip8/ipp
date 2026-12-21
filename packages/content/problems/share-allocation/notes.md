**Approaches**
- Group bids by price (sort by price descending, then timestamp, then user id) and walk the levels keeping `left`, the shares not yet allocated.
- At a level with `m` bids asking for `D` shares in total: if `left >= D`, everyone is filled and `left -= D`. Otherwise this level uses up everything. The insight: round-robin hands one share to each bid in timestamp order before anyone gets a second, so if `left >= m` every bid at the level gets at least one share, and if `left < m` exactly the first `left` bids (by timestamp) get one. No need to simulate share by share.
- Everything at lower prices gets nothing. O(n log n) for the sort.

**Common wrong turns**
- Simulating the round-robin one share at a time: up to 10^9 iterations.
- Summing a level's requests in 32 bits (up to 10^5 · 10^9).
- Forgetting that a level that exactly exhausts the shares (`left == D`) leaves nothing for lower levels, while a level with `left > D` does.
- Sorting by timestamp across levels instead of within a level; or ascending price.
- Returning ids in timestamp order instead of increasing id.

**Hint ladder**
1. Process the bids from the best price down; what do you need to track as you go?
2. At a level where the shares run out, who is guaranteed to get at least one share?
3. In the round-robin, does anyone get a second share before every bid at that price has had one?

**Follow-ups**
- Return each user's allocation, not just who got nothing (now the round-robin must be resolved: full rounds by dividing, then a partial round; sort the level's demands to do it in O(m log m)).
- Pro-rata allocation instead of round-robin, and its rounding rules.
- Bids that can be amended or cancelled until the offering closes.
