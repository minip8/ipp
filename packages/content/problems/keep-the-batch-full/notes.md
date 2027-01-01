**Approaches**
- One request at a time: correct outputs, but a call for every single token.
- Fixed batches: take `slots` requests, run until the last of them is finished, take the next ones. One long answer keeps the other slots empty. The outputs are still right, and only the list of batch sizes shows the difference.
- Expected: a loop with a queue and a list of active requests. Each round: refill from the queue, stop if nobody is active, build the batch, call the model once, add the tokens, and keep only the requests that are not finished. The calls are what is expensive. The loop itself copies at most 20000 sequences of up to 250 tokens.

The model here looks only at the sequence it is given, so the order within a batch does not matter, as long as each token goes to the request it was made for. Ask the candidate how they keep that link: an index of the request per slot is enough.

**Common wrong turns**
- Giving a slot to a request with limit 0, which then gets a token it must not have. Several such requests may follow each other, so skipping them has to be a loop.
- Calling the model with an empty batch, when all requests have limit 0 or after the last one has finished.
- Removing finished requests from the list while walking over it, so that the tokens after it go to the wrong requests.
- Looking for a stop sequence in prompt and output together. With the prompt `[4]` and the output `[5]`, the stop sequence `[4, 5]` has not been written.
- Comparing only the newest token with the stop sequences, or reading before the start of an output that is shorter than the stop sequence.
- Sending only the last token, or the output without its prompt.
- Returning the outputs in the order in which they were finished.

**Hint ladder**
1. What do you have to remember about a request between two calls?
2. Write one round for a full batch. What has to happen before the next round?
3. When does the loop end? Try it with every limit 0.

**Follow-ups**
- Return tokens to the user as they are written. (If a stop sequence is to be hidden from the user, hold back any end of the output that could be its beginning, until it is clear whether the sequence is completed.)
- Hundreds of stop sequences. (Put them in one Aho-Corasick automaton and keep its state per request: constant time per token on average, whatever their number.)
- A real model keeps a cache per sequence, and the first call for a long prompt costs much more than the later ones. (A long new prompt then delays everybody in the batch. Process prompts in pieces, or in calls of their own, and limit the tokens in a batch and not just the sequences.)
- Cache memory runs out while answers grow. (Stop taking new requests early enough, or push one out and compute its cache again later.)
- Short requests wait behind long ones. (Priorities by expected length, which rise with waiting time so that nobody waits forever.)
- Requests arrive while the loop runs, and a user can cancel. (Look at both between calls, where the slots change anyway.)
