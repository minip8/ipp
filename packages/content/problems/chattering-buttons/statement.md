A pinball table has eight buttons. The metal contacts of a button bounce: for a few milliseconds after it is pushed or let go, its signal jumps between 0 and 1. The table reads all buttons at a fixed rate and must report each push only once.

`levels` is one reading of all eight buttons: bit `b` is `1` if the contact of button `b` is closed at that moment. Each button also has a **state**, up or down, which ignores the bouncing. All buttons start **up**.

- The state of a button changes when `steady` readings **in a row** disagree with it: from up to down after `steady` readings of `1`, from down to up after `steady` readings of `0`. The last of these readings is the one that changes the state. A reading that agrees with the state ends the row, and counting starts again from zero.
- A button is **held** if it is still down `hold` readings after the one that changed its state to down. This is reported once for each push.

Implement:

- `ButtonPanel(steady, hold)`
- `sample(levels)` handles the next reading and returns `[pressed, released, held]`. Each is a number in which bit `b` is `1` if, with this reading, button `b` went down, went up, or became held.

If a button goes up exactly `hold` readings after it went down, it is released and not held. The buttons do not affect each other.

**Example**

```
ButtonPanel(2, 3)
sample(1)  -> [0, 0, 0]
sample(0)  -> [0, 0, 0]    only one reading of 1, the count starts again
sample(1)  -> [0, 0, 0]
sample(1)  -> [1, 0, 0]    two in a row: button 0 is down
sample(0)  -> [0, 0, 0]    a bounce, button 0 is still down
sample(1)  -> [0, 0, 0]
sample(1)  -> [0, 0, 1]    three readings after it went down
sample(0)  -> [0, 0, 0]
sample(0)  -> [0, 1, 0]
```

**Constraints**

- `1 <= steady <= 1000`, `1 <= hold <= 10^6`
- `0 <= levels <= 255`
- At most `10^4` calls
