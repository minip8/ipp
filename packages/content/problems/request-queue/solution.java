import java.util.*;

class Solution {
    public long[] completionTimes(int[] arrivals, int[] durations, int capacity) {
        ArrayDeque<Long> inSystem = new ArrayDeque<>();  // finish times still in the system
        long lastFinish = 0;
        long[] out = new long[arrivals.length];
        for (int i = 0; i < arrivals.length; i++) {
            long t = arrivals[i];
            while (!inSystem.isEmpty() && inSystem.peekFirst() <= t) inSystem.pollFirst();
            if (!inSystem.isEmpty() && inSystem.size() - 1 >= capacity) {
                out[i] = -1;
                continue;
            }
            lastFinish = Math.max(t, lastFinish) + durations[i];
            inSystem.addLast(lastFinish);
            out[i] = lastFinish;
        }
        return out;
    }
}
