**Approaches**
- Copy the drawing at every commit: simple and right, but every step costs the size of the drawing. Ruled out.
- A list of `(layer, property, old, new)` per batch, reverted from back to front: correct, but dragging a slider makes a thousand entries for one property.
- Expected: per batch a map `(layer, property) -> [old value or "absent", latest value]`. The first edit of a property in the batch records the old value; later ones only replace the new value. Two stacks, one for undo and one for redo. Undo writes the old values (or removes), redo writes the new ones.

**How it is built up in an interview**
1. `apply` and `undo`, one edit per step, with properties and layers that did not exist.
2. Batches, with repeated edits to one property merged.
3. Redo, discarded by a new edit.

**Common wrong turns**
- Restoring a missing property as 0 or null instead of removing it, or leaving an empty layer behind.
- Overwriting the old value on the second edit of a property in a batch: undo then goes back to a state inside the batch.
- Clearing the redo stack in `commit` instead of in `apply`. An empty `commit` after an undo must not lose it.
- `undo` with an open batch that reverts the last closed batch and leaves the open edits in place.
- Dropping a batch whose old and new values are equal. Here it is still a step; ask the candidate to notice the choice.

**Hint ladder**
1. What is the least you must know about a property to put it back?
2. A property is edited five times in one batch. Which of those values can undo or redo ever need?
3. How do you record that a property was not there at all?

**Follow-ups**
- Delete a property or a whole layer (the new value can be "absent" too).
- Keep only the last N steps, or a memory budget: which end is dropped, and which container?
- A collaborator edits the same property between your edit and your undo. Restore the old value, skip, or merge?
- Nested batches, or a batch that must be abandoned halfway.
