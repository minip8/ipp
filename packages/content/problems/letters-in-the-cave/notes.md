**Approaches**
- Search the whole tree for every letter of the message: right, but O(message * chambers).
- Expected: one walk over the tree in the constructor stores the path of every letter; `encode` joins stored paths. `decode` needs no table: walk down from chamber 0 one digit at a time, and at a dead end write its letter and go back to 0. Both are linear in the text they read and write, after the setup.

**Why decoding is never ambiguous**
Letters are only at dead ends, so no letter's path continues into another's: no code is the start of another code. The first dead end reached is the only possible reading. This is the same property as in Huffman codes.

**Common wrong turns**
- Decoding by growing a string and looking it up in a map after every digit. It works for short codes, but each lookup hashes the whole string, so a long path costs its length squared. It also finds out too late that a passage does not exist.
- Forgetting the check at the end: a code that stops in a middle chamber is invalid, even though every step was possible.
- Returning the letters read before the error instead of `"?"`.
- Recursion. The cave can be one tunnel thousands of chambers deep, more than Python's default limit.
- Carrying a full path string in every stack entry: in a deep cave that is quadratic memory. Keep each chamber's parent and passage number, and build paths only for dead ends, of which there are at most 52.
- Assuming that a chamber has a larger number than the one before it.

**Hint ladder**
1. What is the code of each letter in the example? Could you read a code without spaces in it?
2. Can one letter's code be the beginning of another's?
3. While decoding, what is the least you need to remember between two digits?

**Follow-ups**
- More than ten passages in a chamber: single digits no longer work. Use a list of numbers, a separator, or a fixed number of digits per step; all three keep the code readable in one way only.
- Letters in middle chambers too: then one code can be the start of another, and you need an end mark or a separator.
- Say where an invalid code goes wrong, and return the part that was read.
- You may choose the tree: how do you make messages short when you know how often each letter is used? (Huffman, with up to ten children per node.)
- The code arrives in pieces over a network: keep the current chamber between calls.
