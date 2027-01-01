**Approaches**
- Expected: drop the friendships whose dialects differ by more than 1 and build adjacency lists from the rest. Run a breadth-first search from every person and take the largest distance seen. With `n` people and `m` friendships that is O(n * (n + m)), here about 2.5 * 10^6 steps.
- Floyd-Warshall on the friendships that are left: O(n^3), about 2 * 10^8 steps. Possible in C++, too slow in plain Python, and it ignores that there are few friendships.

**Common wrong turns**
- Checking the dialects of the two end points of a route. The rule is about each single pass: people with dialects 1 and 3 can reach each other through someone with dialect 2.
- Depth-first search for distances. It finds some route, not the shortest.
- Two searches only: from anyone to the furthest person, then from there. That is right for a tree, but not for a graph with cycles, and it sees only one group of people.
- Counting people who cannot be reached as an infinite distance, or stopping after the first group.
- Marking a person as visited when they leave the queue instead of when they enter it: the same person is queued many times.

**Hint ladder**
1. Which friendships matter at all? What is left once the others are gone?
2. How do you find the distance from one given person to everybody else?
3. Every pass costs the same. What does that say about the kind of search, and how often can you afford it?

**Follow-ups**
- The friendships that are left form a tree, with 10^5 people. (Two searches are enough.)
- Passing news takes a different time for each pair of friends. (Dijkstra from every person.)
- A person may learn one more dialect. Who should, so that the most pairs can reach each other? (Simple version: try every person and dialect, and count the group sizes with a search.)
- Return the two people as well. Which rule decides between ties?
