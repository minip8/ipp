**Approach**
- Simulate one hour at a time from a copy of the old state, and stop when nothing is infected. Every machine is infected at most once and for at most `repair` hours, so it always ends.
- Run it for each of the `rows + cols + 1` choices and take the minimum. With a hall of 12 by 12 this is the intended solution.
- Neater: keep the infected machines with the hour they were infected, and let them add 1 to each neighbour's count. Only infected machines cost work.

**How it is built up in an interview.** Each stage has to pass its tests before the next one is shown, so the code should be easy to extend.
1. Clean machines become infected.
2. Patched machines.
3. Repair after a fixed time.
4. Crashes. A crash comes before a repair in the same hour.
5. Switching off a row or column.

**Common wrong turns**
- Changing the grid in place, so that a machine infected this hour already infects its neighbours.
- Off by one in the repair time: with `repair = 1` a machine is infected for exactly one hour and infects others during it.
- Patching a machine that should crash in the same hour.
- Stopping when an hour changes nothing. With `repair > 1` the hall can be quiet for an hour and then change.
- Switching off the line with the most infected machines. A line without any can be the better firebreak.
- Reusing a grid that an earlier attempt has changed.

**Hint ladder**
1. What do you need to remember about an infected machine besides that it is infected?
2. Which states may you look at while working out the next hour?
3. How many ways are there to switch a line off, and what does one simulation cost?

**Follow-ups**
- You may switch off any `j` lines.
- The hall is large and only a few machines are infected: make an hour cost no more than the infected machines.
- The line may be switched off at any hour, not only at the start.
- Which tests would you write for each stage?
