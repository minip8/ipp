**Approaches**
- DP over where the last position starts: `best[i] = min(best[j]) + 1` over all `j` for which notes `j..i` fit under one hand. O(n^2), and a good first answer if the candidate does not trust a greedy.
- Expected: keep the lowest and highest key of the current position. If the next note makes `highest - lowest >= span`, close the position, count a move and start a new one at that note. O(n).
- Fingers: a note's finger is its key minus the lowest key of its position. The lowest key may come last, so fill the fingers in only when the position is closed, and close the last one after the loop.

**Why staying as long as possible is right**
Take any plan with the fewest moves. If its first position ends earlier than it could, let it run on: the second position loses some notes from its front and still fits. Repeat for the next position. The number of moves never goes up.

**How it is built up in an interview**
1. Only the number of moves, often with five fingers.
2. The finger for each note. Many candidates then find that they fixed the thumb at the first note of each position.

**Common wrong turns**
- Putting the thumb, or the middle finger, on the first note of a position. The position is decided by all the notes in it.
- Comparing each note with the one before it instead of with the lowest and highest so far.
- `highest - lowest > span`: five fingers cover a difference of four.
- Forgetting to fill in the last position.
- Recomputing the minimum over the whole position for every note: O(n^2) when one position holds everything.

**Hint ladder**
1. Given a stretch of notes, how do you tell whether one position can play all of it?
2. Is there ever a reason to move earlier than you must?
3. When do you know for certain where the thumb was?

**Follow-ups**
- The notes come as a stream: how late can a finger be announced, and how much has to be stored?
- A move costs the distance the thumb travels, and the total should be smallest. Greedy no longer works; what is the state of the DP?
- Chords: each step is a set of keys pressed together. When is there no answer?
- Two hands. What must be remembered now?
