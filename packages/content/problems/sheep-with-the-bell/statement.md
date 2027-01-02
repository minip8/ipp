A long straight path runs beside a fence with posts `0, 1, ..., n`, all the same distance apart. In thick fog a sheep with a bell stands still at one of the posts. You can walk to any place on the path and listen. The bell sounds louder the nearer you are, but you can only compare it with the last place where you listened.

Implement `findSheep(n, listen)`. It returns the number of the post where the sheep is.

`listen(x)` takes you to place `x`, a whole number, and returns

- `1` if the bell is **louder** than at the place of the call before, so the sheep is nearer to `x`,
- `-1` if it is **quieter**,
- `0` if it sounds the same: both places are equally far from the sheep.

The first call has nothing to compare with and always returns `0`.

The path goes on past both ends of the fence, so `x` may be less than `0` or greater than `n`. It must be between `-10^10` and `10^10`. The sheep is always at a post from `0` to `n`.

You may call `listen` at most

```
⌊log₂(n + 1)⌋ + 3
```

times. For `n = 1000` that is 12 calls. You do not have to listen at the post that you return. Too many calls, or a place that is too far away, stop the test with an error.

**How the tests call it**

Your function gets only `n` and `listen`. In the tests, `sheep` is a list of posts. For each of them your function is called once, with the sheep at this post and a new count of calls. The result is the list of your answers.

**Example**

```
n = 10, the sheep is at post 7

listen(2)  ->  0     the first call
listen(6)  ->  1     1 post away instead of 5
listen(8)  ->  0     also 1 post away
```

The sheep is as far from 6 as from 8, so it must be at post 7.

**Constraints**

- `1 <= n <= 10^9`
