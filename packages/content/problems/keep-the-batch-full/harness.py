# interview++ test harness for "keep-the-batch-full". Appended after the candidate's code in judged
# runs. Plays the model from the test's table and returns the candidate's own outputs, followed by
# the size of every batch; a call that breaks the rules raises.


class DecodeLoopCheck:
    def serve(self, follow, prompts, limits, slots, stopToken, stopSequences):
        sizes = []
        broken = None

        def next_tokens(batch):
            nonlocal broken
            if broken is None:
                if len(batch) == 0:
                    broken = "nextTokens() was called with an empty batch"
                elif len(batch) > slots:
                    broken = f"nextTokens() was called with {len(batch)} sequences, but there are {slots} slots"
                elif any(len(sequence) == 0 for sequence in batch):
                    broken = "nextTokens() was called with an empty sequence"
                elif any(not 0 <= sequence[-1] < len(follow) for sequence in batch):
                    broken = "nextTokens() was called with a token that does not exist"
            if broken is not None:
                raise RuntimeError(broken)
            sizes.append(len(batch))
            return [follow[s[-1]][len(s) % len(follow[s[-1]])] for s in batch]

        outputs = Solution().serve(
            next_tokens, [list(p) for p in prompts], list(limits), slots, stopToken, [list(s) for s in stopSequences]
        )
        if broken is not None:  # the candidate caught it
            raise RuntimeError(broken)
        return [*outputs, sizes]
