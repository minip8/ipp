A magician picks helpers from the people in the audience who have a hand up. Everyone wears a badge with a different number.

People with a hand up hold **places** numbered from `0` without gaps. So that the results can be checked, **the caller draws the random numbers** and passes them in.

- `Volunteers(n)` starts with the hands of badges `0` to `n - 1` up, badge `i` in place `i`.
- `raiseHand(badge)` puts this person in the first free place after everyone else and returns `true`. If the hand is already up, it returns `false` and changes nothing.
- `lowerHand(badge)` takes this person out and returns `true`. The person in the **last** place moves to the empty place, unless the last place is the one that was left. If the hand is not up, it returns `false` and changes nothing.
- `pick(draw)` returns the badge in place `draw`. Nothing changes.
- `pickSeveral(draws)` picks `draws.length` different people and returns their badges in the order picked. For each draw in turn, the person in that place is picked and taken out, and the person in the last place moves to the empty place, just as in `lowerHand`. **When the call returns, everyone is back in the place they had before it.**

Every call should be fast even when 100000 hands are up: constant time on average, and for `pickSeveral` time proportional to the number of draws.

**Example**

```
Volunteers(4)                places hold 0, 1, 2, 3
raiseHand(9)           -> true    0, 1, 2, 3, 9
raiseHand(2)           -> false
lowerHand(1)           -> true    0, 9, 2, 3
pick(1)                -> 9
pickSeveral([0, 0, 1]) -> [0, 3, 9]
pick(0)                -> 0       the places still hold 0, 9, 2, 3
```

In `pickSeveral`, badge 0 is picked first and badge 3 moves to place 0. The second draw picks badge 3, and badge 2 moves to place 0. The places now hold 2 and 9, so the draw `1` picks badge 9.

**Constraints**

- `0 <= n <= 10^5`, `0 <= badge <= 10^9`
- At most `10^5` calls, and at most `10^5` draws in all `pickSeveral` calls together
- `draw` is a place that is taken. In `pickSeveral`, `draws` is not empty and has at most as many numbers as there are hands up; `draws[i]` is a place that is still taken after the first `i` picks.
