**Approaches**
- Expected: for each button its state, a count of readings in a row that disagree with the state, and the reading at which it becomes held. Each reading costs O(1) per button.
- Keeping the last `steady` readings and looking at all of them each time also works, but costs O(steady) per button.
- For a small `steady`, a shift register per button: `history = (history << 1 | level) & mask`. All ones means down, all zeros means up, anything else means no change.

**How it is built up in an interview**
1. One button, report the push only.
2. Report the release as well, with the same rule in the other direction.
3. A long press.
4. Eight buttons, and then all of them at once with bit operations.

**Common wrong turns**
- Reporting the push on every reading while the button is down. An event is a change of state, not a state.
- Starting over only when the signal changes, but not when it agrees with the state. Both come to the same for one signal, but the count must not run on while the signal agrees, or the state flips back.
- Treating a bounce during a long press as a release: the wait for `held` goes on as long as the state is down.
- Counting `held` from the first reading of `1` and not from the change of state.
- Reporting `held` again and again, or together with `released`.
- One shared counter for all buttons.

**Hint ladder**
1. What is the difference between what the contact says and what you believe about the button?
2. What do you have to remember about the readings that disagree with the state?
3. Write down what happens in each of four cases: state up or down, reading 0 or 1.

**All buttons at once (follow-up)**
Store the counts "upright": bit `b` of `c0`, `c1`, ... holds the binary digits of the count of button `b`. For `steady = 4`:

```
d  = levels ^ state       // which buttons disagree
c1 = (c1 ^ c0) & d        // add one, or go back to zero
c0 = ~c0 & d
flip = d & ~(c0 | c1)     // the count went from 3 round to 0
state ^= flip
pressed = flip & state;  released = flip & ~state
```

The same few operations handle 8 or 32 buttons, with no branches, so each reading takes the same time.

**Follow-ups**
- How do you choose the reading rate and `steady`? (Together they must cover the bounce time of the contact, often 5 to 20 ms, and stay short enough that a player does not feel the delay.)
- Do it in a timer interrupt: how does the main loop get the events? (The interrupt adds them to a small queue or sets bits; the main loop must read and clear the bits without losing one that comes in between, for example with interrupts off for a moment or an atomic exchange.)
- Why not one interrupt per change of the signal? (Bouncing causes a burst of them. They are still useful to wake a sleeping device.)
- Report the push at once and ignore the signal for a while afterwards. What do you gain and what do you lose? (No delay, but a single glitch counts as a push.)
- A double click.
- The reading number overflows. (Compare differences of unsigned numbers, or count down per button.)
