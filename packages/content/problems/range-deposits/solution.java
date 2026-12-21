import java.util.*;

class Solution {
    public long highestBalance(int n, int[][] deposits) {
        int m = deposits.length;
        long[][] events = new long[2 * m][];
        for (int i = 0; i < m; i++) {
            events[2 * i] = new long[] {deposits[i][0], deposits[i][2]};
            events[2 * i + 1] = new long[] {(long) deposits[i][1] + 1, -(long) deposits[i][2]};
        }
        Arrays.sort(events, (a, b) -> Long.compare(a[0], b[0]));
        long best = 0, running = 0;
        for (int i = 0; i < events.length;) {
            long pos = events[i][0];
            while (i < events.length && events[i][0] == pos) running += events[i++][1];
            best = Math.max(best, running);
        }
        return best;
    }
}
