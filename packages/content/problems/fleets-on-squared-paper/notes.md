**Approach**
- Per player, a grid that holds the ship number of each square (or "no ship"), a count of squares not yet hit per ship, and a count of ships afloat. Mark a square when it is hit. A shot is then O(1) and a placement O(length).
- Searching every ship's list of squares on each shot is also right, and fine for a real fleet of five or ten ships. A full sheet can hold thousands of one-square ships.

**How it is built up in an interview**
1. Placement alone, with the checks for the edge and for overlap.
2. Shots: miss, hit, sunk.
3. Turns, the end of the game, and the calls that come at the wrong time.

Reading typed coordinates and printing the sheets belongs outside this class. A candidate who proposes that split without being asked is doing well.

**Common wrong turns**
- Writing squares while still checking them: a ship that fails on its third square leaves two behind. Check all, then write.
- Looking only at the start of the ship, or only at its two ends, for overlap: a long ship can cross another in the middle.
- Counting a repeated hit again, which sinks a ship early.
- Firing at the shooter's own sheet, or passing the turn after `"off"` or `"wait"`.
- Negative coordinates: in Python `grid[-1]` is the last row, not an error.
- Giving numbers to refused ships.
- Reporting `"again"` for a repeated shot at water. The rule says it is a miss, so misses need not be remembered.

**Hint ladder**
1. What do you need to know about a square the moment it is hit?
2. How can you tell that a ship is sunk without looking at all its squares?
3. In `place`, at which point are you sure that nothing will go wrong any more?

**Follow-ups**
- Play it in a terminal: read `C7`, ask again after bad input, hide the other player's ships. Which parts can be tested without a terminal? (All the rules, because this class neither reads nor prints.)
- One sheet arrives as a grid of letters, one letter per ship, and ships can have any shape. What changes? (Only the set-up: count the squares of each letter.)
- A hit gives another turn. Where does that go?
- Write a computer player. (After a hit, try the neighbouring squares; before that, fire only at every `m`-th diagonal, where `m` is the length of the shortest ship still afloat.)
- The players sit at two machines. Who keeps the sheets, and what may be sent to each player?
