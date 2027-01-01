**Approaches**
- Expected: a map from id to an append-only list of versions `(author, name, oils)`, plus a map from lower-cased name to the id that holds it now. `search` may scan all formulas: with 2000 calls that is cheap.
- One private step shared by `edit` and `restore`: check the name, move the name index, append the version. `restore` is then an edit with old content.

**How it is built up in an interview**
1. `add`, show the latest, `edit`, `remove`, with unique names.
2. `search` and its order.
3. People, and who may change what.
4. Versions and `restore`. A candidate who stored one mutable record per formula has to rework it here; that is the point of the last level.

**Common wrong turns**
- `restore` without checking that the old name is still free.
- Rejecting an edit that keeps the formula's own name, or changes only its case.
- Forgetting to free the old name after an edit, a restore or a removal.
- Cutting off later versions on `restore` instead of adding one.
- Returning the original author from `show` after a restore.
- Using the number of formulas as the next id: after a removal it repeats one.
- Lower-casing what is stored, so `show` returns the wrong spelling.
- Changing some state before all checks have passed.

**Hint ladder**
1. What do you need in order to tell quickly whether a name is taken, and by whom?
2. What do `edit` and `restore` have in common?
3. Which changes have to touch the name index?

**Follow-ups**
- Many searches over many formulas: keep a map from lower-cased oil to a set of ids, updated from the old and new latest version on every change.
- Long formulas with tiny edits: store differences, with a full copy every so many versions so that `show` stays fast.
- Two people edit the same version at once: send the version the edit was based on, and reject it if it is no longer the latest.
- Undo a removal: mark formulas as removed instead of deleting them, and decide what happens if the name was taken meanwhile.
