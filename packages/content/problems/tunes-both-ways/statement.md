A music box plays a paper strip with one note after another. The strip is given as a string `strip`, where each lowercase letter is a note. Fed in from the other end, it plays the same notes in reverse.

A **mirror tune** is a stretch of one or more neighbouring notes that sounds the same in both directions.

Return all **different** mirror tunes on the strip. A tune that occurs at several places is listed once. Sort them by length, shortest first, and tunes of equal length alphabetically.

**Example**

```
strip  = "pepper"
answer = ["e", "p", "r", "pp", "pep", "eppe"]
```

**Constraints**

- `1 <= strip.length <= 1000`
- `strip` contains only lowercase letters.
