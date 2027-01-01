News in a valley travels from friend to friend. Person `i` speaks dialect `dialect[i]`: 1 on the coast, 2 along the river, 3 in the hills. `friends[j] = [a, b]` says that `a` and `b` are friends.

Two friends understand each other only if their dialects differ by **at most 1**. Only then can news pass between them, in either direction. Coast and hill people never pass news to each other directly, but it may still travel between them through others.

The **distance** between two people is the smallest number of times the news has to be passed on to get from one to the other. Return the largest distance between any two people who can reach each other. If no news can be passed at all, return 0.

**Example**

```
dialect = [1, 2, 3, 3, 1]
friends = [[0, 1], [1, 2], [2, 3], [3, 4], [4, 0]]
answer  = 4
```

Persons 3 and 4 are friends but speak dialects 3 and 1. News from 4 to 3 therefore goes 4, 0, 1, 2, 3, which is four passes. No two people are further apart.

**Constraints**

- `1 <= dialect.length <= 600`, `1 <= dialect[i] <= 3`
- `0 <= friends.length <= 1800`, `0 <= a, b < dialect.length`, `a != b`, and no pair of friends is listed twice, in either order
