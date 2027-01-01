Reindeer herds wander over a wide plain, and their collars report every move. People follow the herds they care about and look at the news whenever they have time. Write the class `HerdNews`.

Every herd starts at position `[0, 0]`, and nobody follows anything yet.

- `move(herd, dx, dy)` adds `dx` and `dy` to the position of `herd`.
- `follow(person, herd)` makes `person` a follower of `herd` and returns the herd's position `[x, y]` at this moment.
- `news(person)` returns every move that is **new** to `person`, as `[herd, dx, dy]`, in the order in which the moves happened. Moves of different herds are mixed in that one order. If there is nothing new, the list is empty.

A move is new to a person if it is a move of a herd the person follows, it happened **after** the person's latest `follow` of that herd, and no earlier `news(person)` has returned it.

So somebody who follows a herd for the second time gets a fresh position, and the moves already counted in that position are no longer news. What one person reads makes no difference to anybody else.

**Example**

```
move(4, 10, 0)
follow(1, 4)     -> [10, 0]
move(4, 0, 5)
follow(2, 4)     -> [10, 5]
follow(1, 9)     -> [0, 0]
move(9, -3, 1)
move(4, 2, 2)
news(1)          -> [[4, 0, 5], [9, -3, 1], [4, 2, 2]]
news(2)          -> [[4, 2, 2]]        person 2 followed after the move (0, 5)
news(1)          -> []                 nothing since the last look
move(9, 1, 1)
follow(1, 9)     -> [-2, 2]
news(1)          -> []                 the move (1, 1) is part of the position above
```

**Constraints**

- `0 <= herd, person <= 10^9`, `-1000 <= dx, dy <= 1000`
- At most `10^5` calls
- All `news` calls of one test together return at most `10^5` moves. The moves that nobody ever reads can be far more.
