In the interview the name score is usually a function that is given. Here it is defined in the statement, so that every test has one answer.

**Approach**
- Listings are nodes and matches are edges; the answer is the connected components. Test every pair and join matching ones with union-find, or run a BFS or DFS.
- O(n^2) pairs with a cheap test each. With 1000 listings that is about 500,000 pairs.
- Split the names into sets of words once, not once per pair. Test the distance first: it is the cheaper test.
- Stay in whole numbers: `dx*dx + dy*dy <= maxDistance^2` and `100 * common > minScore * all`, where `all = |A| + |B| - common`.
- Going through the indices in ascending order and adding each to its root's group gives the required order.

**Common wrong turns**
- Comparing a listing only with the first member of each group. That misses chains, and a listing may also join two groups that were separate so far.
- Mixing up the two limits: the score must be greater, the distance may be equal.
- Rounding the score, or dividing whole numbers. 66.66... is greater than 66.
- 32-bit overflow: the squared distance can reach 8 * 10^12.
- Counting a repeated word twice ("hut hut").
- Union-find without path compression or joining by size: long chains then get slow.

**Hint ladder**
1. If you draw a line between every two listings that match, what is a group in that picture?
2. What happens to two groups when a new listing matches one member of each?
3. Which structure joins groups and tells which group an item is in?

**Follow-ups**
- Far more listings, and no match may be lost: put them into square cells with side `maxDistance`. Two listings within that distance are in the same cell or in neighbouring ones (diagonals included), so each listing is tested only against its own cell and the eight around it. With `maxDistance = 0`, group by exact position instead.
- All listings are in one town, so the cells do not help: a score above 0 needs a common word. Keep a list of listings per word and compare only within a list. Very common words ("hut") still give long lists; looking up only each name's rarest words works if you can show how many of them a match may miss.
- Real latitude and longitude: cells of a fixed number of degrees get narrower towards the poles, so choose their width by the latitude, and let the cells wrap around at 180 degrees.
- New listings arrive one at a time: union-find handles this well. Removing one does not: its group may fall apart and has to be rebuilt.
- Chains can link huts that are far apart. How would you notice, and what rule would you use instead? For example, every member must be close to the centre of the group.
