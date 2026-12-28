A rover stands somewhere in a cave, and its transmitter is broken: you can send it commands, but you never learn where it is or whether a command worked. `cave[r][c]` is one of

- `.` floor
- `#` rock
- `E` the lift, exactly one

The rover starts on some floor cell. The commands `U`, `D`, `L` and `R` move it one cell up, down, left or right. If that cell is rock or outside the cave, the rover stays where it is. As soon as it is on the lift, it is brought up and ignores all further commands.

Return the **shortest** string of commands that brings the rover to the lift from **every** floor cell. If several strings are shortest, return the one that comes first in alphabetical order. If the cave has no floor cell, return the empty string.

The lift can be reached from every floor cell.

**Example**

```
cave = [".E.",
        ".#."]
answer = "ULR"
```

| start | after `U` | after `L` | after `R` |
|---|---|---|---|
| top left | top left | top left | lift |
| top right | top right | lift | |
| bottom left | top left | top left | lift |
| bottom right | top right | lift | |

No string of two commands works from all four cells, and `URL`, the only other string of three that does, comes later in the alphabet.

**Constraints**

- `1 <= rows, cols <= 5`
- The rows have equal length.
