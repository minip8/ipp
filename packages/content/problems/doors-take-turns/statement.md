A museum is a grid of square rooms, and every two neighbouring rooms are joined by a door. In `rooms`, `.` is a room that is open to visitors and `#` is one that is closed today and may not be entered.

To keep people from crowding, the doors take turns:

- in minutes `0, 2, 4, ...` you can only go to the room directly **above** or **below** yours,
- in minutes `1, 3, 5, ...` you can only go to the room directly to the **left** or **right**.

In each minute you either go through one door, which brings you to the next room at the start of the next minute, or stay where you are.

You are in the top-left room at the start of minute `0`. Return the first minute at whose start you can be in the bottom-right room, or `-1` if you can never get there.

**Example**

```
rooms = ["...#",
         ".#..",
         "...."]
answer = 7
```

| minute | what you do | room at the start of the next minute |
|---|---|---|
| 0 | stay | row 0, column 0 |
| 1 | right | row 0, column 1 |
| 2 | stay | row 0, column 1 |
| 3 | right | row 0, column 2 |
| 4 | down | row 1, column 2 |
| 5 | right | row 1, column 3 |
| 6 | down | row 2, column 3 |

Going down to the last row first is no better: that way you arrive at the start of minute 8.

**Constraints**

- `1 <= rooms.length`, `1 <= rooms[0].length`, and there are at most `4 * 10^4` rooms in total
- all strings in `rooms` have the same length and contain only `.` and `#`
- the top-left and the bottom-right room are open; they may be the same room
