**Approaches**
- For each opening tag of the actor, find its closing tag and cut out the parts inside. Works on small scripts, but deep nesting makes it O(n^2), and it collects the text part by part instead of in script order.
- Expected: one pass with a stack of open names. An opening tag pushes, a closing tag pops, and a piece of text belongs to the name on top of the stack. O(n) time, and O(n) space for the stack and the answer.

**Why it works**
Parts never cross, so the open parts at any position form a chain, each inside the one before. The top of the stack is the last one opened, which is the innermost.

**Common wrong turns**
- Asking whether *any* open name starts with `initial`. In `<sam>Who is <owl>Hoo</owl>` the owl's text would be read too.
- Keeping only the current name in a variable: after a closing tag the outer voice goes on, so its name is needed again.
- Collecting all text of a part before going on. `<sam>a<sue>b</sue>c</sam>` must give `a b c`, not `a c b`.
- Looking at the top of an empty stack for text outside all parts.
- Trimming only the final answer, or joining empty pieces, which leaves double spaces.
- Recursion per part: the nesting can be more than ten thousand deep.
- Building the answer with `answer = answer + piece`, which copies it each time.

**Hint ladder**
1. Who speaks a given letter of the text? What do you need to know about the tags before it?
2. When a part ends, who speaks next?
3. Which structure gives back the part opened last?

**Follow-ups**
- The script may be broken: a part never closed, or the wrong closing tag. (Compare each closing name with the top of the stack; at the end the stack must be empty. Report the position.)
- Tags can have attributes, such as `<sam mood="a > b">`. (Searching for the next `>` is no longer enough: the scanner has to know whether it is inside quotes.)
- Self-closing tags such as `<pause/>`. (They end a piece but do not touch the stack.)
- The script arrives in chunks. (Keep the stack, the unfinished tag and the unfinished piece between chunks.)
- Return the lines of every voice. (A map from name to its pieces, filled in the same pass.)
