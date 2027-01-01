A robot with one hand plays a melody. `keys[i]` is the number of the piano key for note `i`, and the notes are played in order, one at a time.

The hand has `span` fingers, numbered from `0` (the thumb) to `span - 1`. They rest on `span` neighbouring keys: with the thumb on key `t`, finger `f` plays key `t + f`, and no other keys can be reached. To reach anything else, the whole hand must move. Putting the hand down before the first note is free; every later change of position is one move.

Design `HandPlan`:

- `HandPlan(keys, span)` receives the whole melody.
- `moves()` returns the fewest moves with which the melody can be played.
- `fingers()` returns an array with the finger that plays each note.

Several plans can have the fewest moves. `fingers()` describes this one:

1. The hand stays in its first position for as many notes as possible, then in its second position for as many notes as possible, and so on.
2. In each position, the thumb rests on the lowest key that is played there.

The thumb may rest on any whole number, so the ends of the keyboard do not matter.

**Example**

```
keys = [62, 64, 60, 65, 67, 64]
span = 5

moves()   -> 1
fingers() -> [2, 4, 0, 1, 3, 0]
```

The first three notes are played with the thumb on key 60. Key 65 is out of reach from there, so the hand moves, and the last three notes are played with the thumb on key 64.

**Constraints**

- `1 <= keys.length <= 5 * 10^4`
- `0 <= keys[i] <= 10^9`, `1 <= span <= 10^9`
- `moves()` and `fingers()` may be called in any order and more than once.
