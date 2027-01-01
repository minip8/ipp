**Approaches**
- Try every chain with a recursive search: right on tiny inputs, exponential in general. A chain of people who each know the next two already breaks it.
- Bellman-Ford, O(n * contacts): right, and fast enough here for a compiled language.
- Expected: Dijkstra from person 0. An edge from `i` to `j` costs `(i - j)^2`, or 0 if `i` is 0. No cost is negative, so the first time a person is taken from the heap their cost is final. O(contacts * log contacts).

**Common wrong turns**
- Breadth-first search for the fewest introductions. Many small steps are cheaper than one big one: ten steps of 1 cost 10, one step of 10 costs 100.
- Dynamic programming in order of rank. Introductions can also go to a lower rank, and the cheapest chain may need that.
- Charging for the introductions that person 0 makes, or treating the contacts as going both ways.
- Marking a person as done when they are first put in the heap instead of when they are taken out.
- 32-bit overflow. One introduction costs less than 4 * 10^6, but a chain that jumps between low and high ranks can cost more than 2.6 * 10^9 in total.
- Returning the "infinite" start value instead of -1.

**Hint ladder**
1. What are the nodes and edges here, and what does an edge cost?
2. Which people can you meet for nothing? Who is the cheapest person to meet after them?
3. Can a person you meet later make that one cheaper?

**Follow-ups**
- Return the chain as well. (Remember for each person who introduced them in the cheapest way, and walk back from the end.)
- Everybody can introduce you to everybody else, except that person 0 knows only person 1. What is the answer for `n > 1`? (`n - 2`: a step of `d` ranks costs `d^2`, which is at least `d`, and steps of 1 reach that minimum.)
- At most `k` introductions. (The state becomes person and introductions used, or run `k` rounds of Bellman-Ford.)
- The lists arrive as strings such as `"1 2"`, with an empty string for nobody. What can go wrong when parsing?
