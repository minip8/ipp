**Approaches**
- After every card, walk left and right from it over the letters. Right, but a long text whose cards come nearly in order is walked again for every card: O(cards^2).
- Expected: keep the signs in a hash map by number, and for every run of letters remember at its first card where it ends and at its last card where it starts. A new letter joins the run to its left, the run to its right, or both, by changing two entries. Then look at the cards just outside the new run. A new hyphen can complete the run that starts right after it and the run that ends right before it. O(1) per card, plus the letters of the messages called out. Each letter is called out at most once, so the total is O(cards).
- Union-find with the smallest and largest number per group works too, with more code.

**How it is built up in an interview**
1. Cards arrive in order: a plain scan.
2. Any order, each message complete only once.
3. Two messages completed by one hyphen, then the rule about old news.

**Common wrong turns**
- Looking for a message only when a hyphen arrives. The last missing card is often a letter.
- Updating the far end only at the new card. After a join, both outer ends of the run have to point at each other; the entries in the middle may be out of date, because nobody reads them again.
- Accepting a single letter as a message.
- Looking only at the run to the right of a new hyphen. If that run is a single letter or not complete, the message on the left is the one to call out.
- Handling a repeated card as new. It would treat an inner letter of a run as an end and read an entry that is out of date.
- An array indexed by the card number: numbers go up to 10^15.
- Building the text of the run at every join. Joining strings costs their length each time; build the text only when it is called out.

**Hint ladder**
1. Which messages can one new letter complete? And one new hyphen?
2. You have a run of 1000 letters and the next one arrives. What do you need to know about the run?
3. Which cards of a run can a new card ever touch?

**Follow-ups**
- Numbers use all 64 bits, from 0 to 2^64 - 1. (Use an unsigned type. `number - 1` at 0 and `number + 1` at the top wrap around and would join the two ends of the range; check before stepping.)
- The reader runs for months. What can be thrown away? (Everything up to the last letter of the last message called out. The hyphen after it can start the next message and has to stay. Later cards with such small numbers can be ignored.)
- Call out the messages in the order of the text and never drop one. (Then a gap has to be waited for. Ask how long, and what happens if the card never comes.)
