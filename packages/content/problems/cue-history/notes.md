**Approaches**
- Expected: two stacks. `run` pushes on the history and clears the redo stack, `undo` moves the top of the history to the redo stack, `redo` moves it back. Each call is O(1) apart from building the returned list.
- One list and a length also works: `undo` and `redo` move the length by one, and `run` cuts the list at the length before it appends.
- A copy of the history after every step is right too, but uses quadratic memory. It is worth asking what the copies are for.

**How it is built up in an interview**
1. `run` and `undo` only: one stack.
2. `redo`. Let the candidate say what a new cue after an undo should do before you tell them.
3. Talk through cues that really change something (see the follow-ups).

**Common wrong turns**
- Not clearing the redo stack in `run`, so that an old cue comes back behind a newer one.
- Clearing it in `run` only when the new cue differs from the one that was undone. Running the same cue again is still a new cue.
- `redo` implemented by calling `run`, which clears the cues that are still waiting to be put back.
- Popping from an empty list.
- Returning the internal list itself: the caller's earlier results then change with later calls.

**Hint ladder**
1. Which cue does `undo` need? Which structure gives you that one cheaply?
2. Where should the cue go when it is taken out?
3. After two undos, which cue comes back first?

**Follow-ups**
- Cues have effects, such as setting a lamp to 70%. What must an entry hold? (Either an inverse, which needs the old value read when the cue runs, or a snapshot of what the cue touched.)
- An inverse fails halfway. What state is the history in?
- Keep only the last 100 steps. (Drop from the old end, so a deque.)
- Some cues must run after others, and a batch is given with these dependencies. Find an order. (Topological sort; report a cycle. Undoing in the reverse of the order that was run is always safe.)
- Several steps grouped into one undo.
