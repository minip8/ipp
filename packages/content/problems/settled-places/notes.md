**Approaches**
- Try every order that agrees with the results: n! of them.
- Expected: draw an edge from winner to loser. Everyone reachable from a player is weaker; everyone who can reach the player is stronger. The place is settled exactly when `stronger + weaker == n - 1`, and it is then `stronger + 1`. A search from every player is O(n * (n + m)); counting each player reached as "one more stronger" for that player avoids a second graph.
- With bitsets: in topological order, a player's set of stronger players is the union of the winners' sets and the winners themselves. O(n + m * n / 64).
- Floyd-Warshall reachability is O(n^3): fine in C++ at this size, too slow in plain Python unless the rows are bitsets.

**Why the count is enough**
If some player `q` is neither above nor below `p`, there is an order with `q` just before `p` and another with `q` just after, so the place of `p` moves. Ask for this argument; many candidates only assert the rule.

**Common wrong turns**
- Counting direct wins and losses only. Results chain.
- Running one topological sort and returning positions: that is one possible order, not what all orders share.
- Counting paths rather than players: two routes to the same player count once, and results can repeat.
- Returning the best place a player could have when it is not settled. It should be 0.

**Hint ladder**
1. 3 beat 0 and 0 beat 4. What do you know about 3 and 4?
2. For one player, whom can you place above and whom below?
3. What is left over when the place is settled?

**Follow-ups**
- For players that are not settled, return the best and worst possible place (`stronger + 1` and `n - weaker`).
- Results arrive one at a time: after which one is every place known? (When neighbours in the order have all met directly.)
- Do it in O(n + m). In Kahn's algorithm, a player who is alone in the queue is stronger than exactly the players not yet removed, which gives `weaker`. The same from the bottom gives `stronger`. The place is settled if the player was alone both times **and** the two counts add up to `n - 1`. Being alone is not enough: with two players and no results, the one removed second is alone both times.
- What if results may contradict each other? Find the cycle and report it.
