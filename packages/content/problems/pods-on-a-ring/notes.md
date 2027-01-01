**How the round runs.** The candidate gets a small project with failing tests, repairs the round robin, then writes the consistent-hash strategy. Here the C++ and Python editors start with the broken version; in other languages the candidate starts from the rules. Ask them to say what each bug does before they change anything.

**The planted bugs in `next`**
1. `"heatlhy"` is misspelled, so no pod ever counts as healthy and every call returns `-1`.
2. `turn` goes up before it is used, so the first pick is pod 1 instead of pod 0.
3. `turn` indexes the list of pods that are healthy *now*. When a pod goes down or comes back the list shifts, and some pod is skipped or picked twice. With pods 0 to 3, take 0 and 1, then let pod 0 go down: index 2 of `[1, 2, 3]` is pod 3, and pod 2 has lost its turn.

Fixing only the first two passes any test in which no status changes, so a good candidate writes a test for the third.

**Approaches**
- `next`: remember the last pod returned and step through the full list from there, skipping pods that are down. O(pods) per call. A sorted set of the healthy pods and a search for the first one above the last is O(log pods).
- `route`, simple: look at every point of every healthy pod. Right, but O(points) per call.
- `route`, usual: sort all points once, binary search for the first at or after `key`, and walk on past points of pods that are down. O(log points) plus the walk, which is short unless most pods are down. A status change is then O(1).
- The reference keeps only the points of healthy pods in an ordered structure, so `route` never walks and a status change updates that pod's points.

**Why only the failed pod's users move.** Users whose first healthy point belongs to another pod still find the same point first. When the pod comes back its points are where they were, so exactly its old users return. With `key % healthy.size()` almost everybody moves.

**Common wrong turns**
- Moving the turn on when every pod is down.
- Forgetting to wrap round after the highest point, or treating a point at `key` as already passed.
- Adding a pod's points a second time when it is set to healthy twice.
- Looking only at the next point, not the next *healthy* one: two or more pods in a row can be down.

**Hint ladder**
1. Which value should survive between two calls of `next`, so that a status change cannot disturb it?
2. Draw the ring. Which users have to move when one pod goes down?
3. With the points sorted, how do you find the first one at or after `key`?

**Follow-ups**
- Why several points per pod? With one each, the stretches have very different lengths, and a failed pod's whole load lands on a single neighbour. Many points even out both.
- Where do the points come from? Hash something like `"pod-3#17"` with a fixed hash function. Python's built-in `hash` of a string differs between processes, so two routers would disagree.
- Test it as a property: for many keys, compare the answers before and after a pod goes down. Only keys that had that pod may change. After it recovers, all answers are as before.
- Pods of different sizes: give a larger pod more points.
- A pod that keeps failing and recovering makes its users jump back and forth. Wait for several good health checks before it counts as healthy again.
- Several threads: readers use an immutable ring, and a status change builds a new one and swaps the pointer.
