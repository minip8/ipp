An arcade cabinet has six keys: `U`, `D`, `L` and `R` for the directions, `P` for punch and `K` for kick. A player performs a special move by pressing its keys one directly after the other.

- `MoveDetector()` starts with no moves and no keys pressed.
- `addMove(sequence, name)` adds a move. If a move with exactly this sequence exists, it gets the new name instead.
- `press(key)` handles one key press and returns the names of all moves that it completes, **shortest sequence first**.
- `replay(keys)` handles a recording: it does the same as calling `press` for each key from left to right, but returns only how many moves were completed in total.

A move is completed by a press if the last keys pressed, up to and including this one, are exactly its sequence. Moves can overlap, and completing a move does not clear the keys before it. All earlier presses count, including those in a recording and those from before the move was added.

**Example**

```
addMove("RP", "Jab")
addMove("DRP", "Comet")
press("D")         -> []
press("R")         -> []
press("P")         -> ["Jab", "Comet"]
addMove("PDRP", "Echo")
replay("DRPK")     -> 3     its "P" completes "Jab", "Comet" and "Echo"
addMove("PK", "Sweep")
addMove("KP", "Flip")
press("P")         -> ["Flip"]
```

**Constraints**

- At most `1000` calls of `addMove`; a sequence has 1 to `200` keys, and all sequences together at most `5 * 10^4`
- A name has 1 to 20 letters; different moves may have the same name
- At most `5000` calls of `press`; all recordings together have at most `3 * 10^4` keys
