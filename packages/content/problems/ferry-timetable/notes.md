The question behind it is often only "can they get there?", which is `answer != -1`. Start with that version and ask for the earliest arrival next.

**Approaches** (E sailings)
- Expected: one pass over the sailings in order of departure. Keep the earliest known arrival `best[island]`, with `best[source] = ready`. For each sailing, if `best[from] <= depart`, set `best[to] = min(best[to], arrive)`. O(E log E).
- Why one pass is enough: every sailing takes at least a minute, so any sailing that could bring the traveller to `from` in time departed strictly earlier and has already been handled.
- Sorting by arrival instead is right too: along any route each leg arrives before the next one does. If the candidate picks it, ask for that argument.
- Dijkstra on arrival times: take the island with the earliest arrival, look at its sailings that depart at or after that time. Right, because being on an island earlier never hurts. O(E log E) as well, with more code.
- Repeated passes in any order until nothing changes (Bellman-Ford): right, but up to E passes.

**Common wrong turns**
- Plain BFS or DFS with a visited set: the first way found to an island may arrive too late for the connection, while another way arrives in time.
- Keeping only the fastest sailing between two islands, or only the first one to depart. Which one helps depends on when the traveller gets there.
- `<` instead of `<=` when boarding at the minute of arrival.
- Treating the sailing's length as an edge weight and forgetting the waiting time.

**Hint ladder**
1. What do you need to know about an island to decide which sailings can be boarded there?
2. Two ways lead to the same island. Is there ever a reason to keep the later one?
3. In which order could you read the timetable so that you never have to go back?

**Follow-ups**
- Return the sailings to take. (Store for each island the sailing that set `best`, and walk back from `target`.)
- Sailings that take no time (`depart = arrive`). (Sorting by departure no longer settles the order within one minute. Repeat within each group of equal times until nothing changes, or use Dijkstra.)
- Changing ferries takes `c` minutes. (Compare with `best[from] + c`, except at the source.)
- Arrive by a deadline but leave as late as possible. (The same pass backwards, from `target`.)
- Many questions with the same source and ready time, or the same timetable every day.
- Fewest ferries among the routes with the earliest arrival. (One number per island is no longer enough.)
