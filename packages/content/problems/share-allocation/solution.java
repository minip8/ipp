import java.util.*;

class Solution {
    public int[] unfilledBidders(int[][] bids, int totalShares) {
        int[][] order = bids.clone();
        Arrays.sort(order, (a, b) -> {
            if (a[2] != b[2]) return Integer.compare(b[2], a[2]);  // price, highest first
            if (a[3] != b[3]) return Integer.compare(a[3], b[3]);  // then earliest
            return Integer.compare(a[0], b[0]);
        });
        long left = totalShares;
        List<Integer> unfilled = new ArrayList<>();
        for (int i = 0; i < order.length;) {
            int j = i;
            long demand = 0;
            while (j < order.length && order[j][2] == order[i][2]) demand += order[j++][1];
            if (left >= demand) {
                left -= demand;
            } else {
                // Shares run out at this level: the earliest `left` bids get at least one each.
                for (long k = i + Math.min(left, j - i); k < j; k++) unfilled.add(order[(int) k][0]);
                left = 0;
            }
            i = j;
        }
        Collections.sort(unfilled);
        return unfilled.stream().mapToInt(Integer::intValue).toArray();
    }
}
