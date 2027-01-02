**Approaches**
- Expected: a map from names to token lists, and one function that carries out a token list on a shared stack. For a name it calls itself with the stored list. A set of the names that are being carried out now finds loops: add the name before the call, and take it out after it.
- Without recursion: a stack of (token list, position). A name leaves the set when its list is finished.
- Pasting the meanings into the line as text, again and again, is slow, and it loses the information where a meaning ends, so loops are hard to see.

**How it is built up in an interview**
1. Numbers and operators only.
2. `dup`, `swap`, `drop`: what must be on the stack for each?
3. Names, first without other names inside them.
4. Names inside names. Ask what should happen when a name inside is defined again. Here the newest meaning counts.
5. Loops.

**Common wrong turns**
- Replacing names when the definition is read. That fixes the meaning too early, and fails for names that are defined later.
- Calling it a loop whenever a name is reached a second time. `square square` is fine: the first has ended.
- Looking for loops when a definition is read. At that moment there may be none yet, or there may be one that no calculation ever reaches.
- A depth limit instead of a set: it reports `"loop"` too late, when the stack is already empty or full.
- Reporting `"unknown"` before an error that comes earlier, for example after looking up all names at the start.
- Mixing up the operands of `-`.
- Taking `-3` for an operator.

**Hint ladder**
1. What does a name do that a number or an operator does not?
2. Which state do a line and the meaning of a name share, and which does each have for itself?
3. `a = b`, `b = a`. What do you know at the moment when you reach `a` for the second time? How is that different from `a a`?

**Follow-ups**
- A word with a condition, such as `if`. Recursion can now end. What do you do about endless loops then?
- The same words are used millions of times. How would you translate them into something faster, and when is the translation out of date?
- Words that are built from doubled words grow exponentially. How do you protect a server that runs the lines of strangers?
- An `undo` that brings back the earlier meaning of a name.
