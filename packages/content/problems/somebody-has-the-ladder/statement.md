A tool library lends ladders, drills and the like. The program in the editor keeps its books. It runs, but the staff say that it is **sometimes wrong**. Read it, find out where it departs from the rules below, and repair it. Change no more than you need to.

**The rules**

Tools and members are numbered from 0. There are `copies[t]` copies of tool `t`, all alike. `supporter[m]` says whether member `m` is a supporter.

- `request(member, tool)`: the member asks for a tool. If they already have it on loan, have a copy on the shelf or wait for one, the answer is `"refused"`. If a copy is free, it goes on the **shelf** for them: `"ready"`. Otherwise they join the tool's waiting list: `"waiting"`.
- `collect(member, tool)`: the member takes their copy from the shelf, and the loan begins. Returns `false`, and changes nothing, if there is no copy on the shelf for them, or if they have as many loans as they may have: 2, or 4 for a supporter.
- `giveBack(member, tool)`: ends the loan and returns the fee in cents, or `-1` if there is no such loan.
- `cancel(member, tool)`: the member gives up their copy on the shelf or their place on the waiting list. Returns `false` if they have neither.
- `nextDay()`: a new day begins.
- `place(member, tool)`: 1 if the member is first on the waiting list, 2 if second, and so on; 0 if they are not on it.
- `report(tool)`: the number of copies that are free, on the shelf and on loan, and the number of members waiting.

**Shelf.** A copy put on the shelf on day `d` is kept for the member up to and including day `d + 2`, or `d + 5` for a supporter. When the day after that begins, the member loses it.

**Waiting list.** Whenever a copy comes free, because it was given back, cancelled or not collected in time, it goes on the shelf at once for the member who has waited longest.

**Fee.** A loan that begins on day `d` is due on day `d + 7`. Each day after that, up to and including the day on which the tool comes back, costs 50 cents. Sundays are free, and no fee is higher than 300 cents. Day 1, on which the program starts, is a Monday.

The library is closed on Sundays, but members may do everything online or through the drop box, so the methods can be called on any day.

**Constraints**

- 1 to 20 tools, `1 <= copies[t] <= 5`, 1 to 50 members
- At most 1,000 calls in a test
