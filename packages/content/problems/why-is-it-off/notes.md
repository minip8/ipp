Candidates report this as a round with an AI assistant allowed and a supplied parser that is broken: it stores `login, maps` as one name. To run it that way, let the candidate write or generate a first parser, then ask how they would find out that it is wrong.

**Approach**
1. Parse once in the constructor: countries as a set, versions as lists of numbers, needs as a map from feature to a set of names, and the reverse map.
2. `check` starts with country and version, which need no graph.
3. Walk from `feature` along the needs. Skip active features; note missing ones without going further; continue through features in `rollouts`.
4. If the walk comes back to `feature`, it is in a cycle. The members are the features the walk reached from which one can also get back to `feature`: a second walk along the reverse map, inside the reached set.
5. Otherwise, check the reached features for any cycle, by removing features without open needs until none is left to remove (Kahn) or with a three-colour DFS.
6. Then the missing names, then `on`.

Each call is O(features + needs). One DFS with colours and a path stack also finds cycles: when it meets a feature on the path, the part of the path from there on is a cycle. That gives one cycle, which is all there is in simple cases. If several cycles share a feature, the members asked for here are its strongly connected component, and one stack suffix can be too short.

**Common wrong turns**
- Comparing versions as strings or as decimals: `4.10` is then lower than `4.9`.
- `4` and `4.0` compared as lists of different length.
- Not trimming names, or letting a second line of a feature replace the first.
- Reporting a feature that only leads into a cycle as a member of it.
- Following the needs of an active feature. An active feature can break a cycle.
- No visited set: with layers of features that all need the next layer, the number of paths doubles at every layer.
- Calling a feature seen twice a cycle. Two features may need the same third one.
- Stopping at the first missing feature when a cycle comes later in the walk; the cycle has priority.

**Hint ladder**
1. Which parts of the answer do not need the dependencies at all?
2. Which features can you reach from this one, and where do you stop?
3. How can you tell "I am in the cycle" from "I run into a cycle"?
4. Member of the same cycle: what has to be true in both directions?

**Follow-ups**
- Which tests would you write first? (One need; a need met by `rollouts`; a and b needing each other; c needing a, which is in a cycle with b; a long tail into a cycle; an active feature inside a cycle.)
- A needed feature in `rollouts` must itself be available for this visitor's country and version. What changes, and what should the reason say?
- Many calls with the same file: what can be computed once? (Without active features, components and missing names per feature. Active features change the graph, so the results cannot simply be reused then.)
- Roll out to a percentage of visitors, where a visitor must always get the same answer. (Hash the feature name with the visitor id.)
- What should happen with a broken line in the file: refuse the whole file, or go on with the rest?
