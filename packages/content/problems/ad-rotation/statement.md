A page shows one ad at a time and must not show the same ad twice in a row. Implement `AdRotation`:

- `add(adId, score)` adds an ad. Every `adId` is added at most once.
- `next()` picks the ad to show and returns its id. It is the ad with the **highest score**, leaving out the ad that the previous call of `next()` returned. If several have that score, the **smallest id** wins. Showing an ad lowers its score by 1; scores may become negative.

If there is no ad to show, `next()` returns `-1`. Nothing was shown then, so the following call leaves nothing out.

**Example**

```
add(1, 5)
add(2, 3)
next() -> 1     ad 1 drops to 4
next() -> 2     ad 1 was just shown; ad 2 drops to 2
next() -> 1     ad 1 drops to 3
```

**Constraints**

- `1 <= adId <= 10^9` and `-10^9 <= score <= 10^9`
- At most `10^5` calls in total
