**Approaches**
- As described: keep the adverts that are left in a list, and walk it once or twice per page. Removing from the middle of an array costs extra; a linked list, or writing the skipped adverts to a new list, avoids that. It is right, and enough for a page of results, but O(n^2) when one seller has a long run of adverts at the top: every page walks past all of them.
- Expected for large input: one queue of adverts per seller, and a heap with the **best remaining advert of each seller**. Step 1 takes up to `size` adverts from the heap, without putting anything back. Then the next advert of each of these sellers goes into the heap. If the page still has room, the heap was empty in step 1, so every seller with adverts left was on the page; step 2 takes the best advert from the heap, puts in the next one of the same seller, and goes on until the page is full. Each advert enters and leaves the heap once: O(n log n).

**Why the heap gives the same page**
In step 1 a seller can only appear with their best remaining advert, and the walk meets these adverts from best to worst. In step 2 the best advert left is always the first one in the queue of its seller.

**Common wrong turns**
- Putting the next advert of a seller into the heap during step 1, which can show the seller twice while others wait.
- Sorting the finished page by rank. The adverts of step 2 stand below those of step 1, even if they are better.
- Leaving the page short when there are not enough different sellers, or going on for ever because nothing new can be added.
- Remembering the sellers over all pages instead of for one page.
- Reserving `size` places for every page: `size` can be far larger than the number of adverts.

**Hint ladder**
1. Write down the walk for one page. What do you keep for the next page?
2. One seller has the best 50,000 adverts. Which of them can be used in step 1 of the next page?
3. Which adverts can come next at any moment, at most one per seller? How do you get the best of them quickly?

**Follow-ups**
- At most two adverts per seller on a page in step 1. (A seller's next advert goes back into the heap at once after the first one, and waits after the second.)
- The rows come as text, `seller,advert,score,city`, and the pages are printed with an empty line in between. (Parse at the edge and keep this function; no empty line after the last page.)
- Only page 40 is asked for. Can you skip the first 39? (Not in general: what is left depends on all earlier pages. Store the order once per search.)
- New adverts come in while somebody is turning the pages. (Keep the result as it was when the search began, or keep a list of what this visitor has seen.)
- Is this fair to a seller with many good adverts? What would you measure before shipping it?
