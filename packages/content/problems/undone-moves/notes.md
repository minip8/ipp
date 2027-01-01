**Approaches**
- Delete pairs in passes over the whole string until a pass changes nothing. Right, but a string like `UUU...DDD` loses one pair per pass: O(n^2).
- Expected: one pass with a stack of the moves kept so far. If the next move is the opposite of the top, pop; otherwise push. The stack never holds two opposite neighbours, so what is left is the answer. O(n) time and space.
- In place: a write index into the same string acts as the stack.

**Common wrong turns**
- Counting: `U` minus `D` and `L` minus `R`. That gives the final position, not the string; `ULDR` keeps all four moves.
- One pass without looking back after a deletion.
- Cancelling equal neighbours instead of opposite ones.
- Reading the top of an empty stack.
- Building the result by repeated string copies, which brings back O(n^2).

**Hint ladder**
1. After a deletion, which two moves are new neighbours?
2. Reading from left to right, which earlier move can the next one cancel with?
3. What structure gives you the latest move that is still there?

**Follow-ups**
- Why does the order of deletions not matter? (When two possible deletions overlap, they look like `UDU`, and either one leaves `U`.)
- Another rule: lowercase letters, where neighbours vanish if they are next to each other in the alphabet, such as `ab` or `ba`. Does the order matter now? (Yes: `abc` leaves `c` or `a`.) Deleting the leftmost pair first settles it, and the same stack does exactly that. Ask whether `a` and `z` count as neighbours.
- The moves arrive as a stream, and the current result is asked for at any time.
- Return the original positions of the moves that are left. Is that independent of the order? (No: in `UDU` either `U` may be the one left.)
- The string is split over several machines. What does each send on? (Its own tidied part; joining two parts cancels only at the seam.)
