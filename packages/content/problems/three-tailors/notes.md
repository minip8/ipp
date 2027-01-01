This is a job-shop problem in which the worker for each step is also a choice. It is NP-hard, so nobody should look for a fast exact method. The small limit asks for a well-organised search. In the reported round the input was larger and a good answer was enough: see the follow-ups, and spend time there.

**Approaches**
- Every step to its fastest tailor, garment by garment: a baseline. It fails when one tailor is the fastest at everything.
- Greedy simulation: take the garment with the longest remaining work, give its next step to the tailor who would finish it first. Good in practice, not always best.
- Expected: depth-first search over "which garment goes next, and who does its next step". The step starts as soon as both the garment and the tailor are free. The state is the next step and the free time of each garment, and the free time of each tailor.

**Why starting as soon as possible is enough**
Take a best plan and add its steps in order of their start times. Each one is the latest so far for its garment and its tailor, so starting it when both are free is never later than in the plan. So some order of additions reaches the best finish, and it is enough to try additions whose start times never go down.

**Cutting the search down** (without it there can be 8! * 3^8 = 2.6 * 10^8 sequences)
- Lower bounds. A garment needs its free time plus the fastest time of every step left. All the work left needs at least (sum of the tailors' free times + fastest time of every step left) / 3, rounded up. Give up when a bound is not below the best finish so far.
- Try the choices that end first before the others, so that a good finish is found early.
- Remember the states already visited.
- Only additions whose start is not before the previous start.

**Common wrong turns**
- Choosing the tailors first and then the order, each on its own: the two choices affect each other.
- Never letting a tailor wait while there is work. Sample 3 needs a wait.
- Forgetting to undo a choice when going back.
- A lower bound that is too high, for example one that uses average times. It cuts off the best plan.

**Hint ladder**
1. Write a function that plays out one plan. What does it need to be told?
2. At any moment, what are the choices for the next step that gets added?
3. What is the least time that the remaining work can still take?
4. Which choice should be tried first so that this bound helps early?

**Follow-ups**
- 50 garments: the greedy simulation, then local search (move one step to another tailor, swap two steps, keep what helps). Report the distance to the lower bound, since the best finish is not known.
- Shared machines: only one garment at a time can be at the sewing machine. A step then also waits for its machine, which becomes one more free time in the state.
- New garments arrive during the day: keep what has been started and plan the rest again.
- How do you test a planner whose answers are not unique? Check that the plan follows the rules, recompute its finish, and compare with the exact search on small orders.
- Return the plan as well: store the choices whenever the best finish improves.
