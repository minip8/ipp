**Approaches**
- Second by second: O(seconds * children). Right for small times, and a good first version in a short interview.
- Expected: handle each stretch between two turns at once. In a stretch of `d` seconds, with the parent at `w` and a child at `p`:
  - behind the parent, or at the same position: the child is never seen and moves `d`. Facing right, both move at the same speed; facing left, they move apart.
  - in front, parent facing left: they are `w - p` apart, the parent closes the gap in that many seconds, and the child walks for the rest: `p + max(0, d - (w - p))`.
  - in front, parent facing right: the child waits until the parent arrives and then walks along: `max(p, w + d)`.
- O(children * turns). There is one change per stretch at most, because a child who is not seen stays unseen until the next turn.

**Worth asking for**
- What happens when parent and child share a position? Here the child is not seen. The rule decides whether a child can walk along with the parent.
- Does the turn at second `t` count before or after the move at `t`?

**Common wrong turns**
- Facing left, taking the closing speed as 2. The child stands still while seen, so it is 1.
- Leaving out the last stretch, from the last turn to `seconds`, or using turns at or after `seconds`.
- Moving the parent first and judging the view by the new position.
- A turn at second 0: the first stretch is empty and the parent faces right from the start.

**Hint ladder**
1. Write the loop over seconds. What makes it slow?
2. Between two turns, how often can one child change between seen and not seen?
3. When does that happen, facing left and facing right?

**Follow-ups**
- Continuous time: turns and positions are real numbers. The same stretches work, and the meeting moments become fractions.
- 10^5 children and 10^5 turns. (A child who starts further right never ends up further left, so binary search for the last one who fails to arrive.)
- Several parents.
- When does each child arrive?
