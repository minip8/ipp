import java.util.*;

class Solution {
    public int longestUnderCap(int[] nums, long k) {
        int n = nums.length;
        long[] maxima = new long[n + 1];  // prefix maxima of the prefix sums, P[0] = 0 included
        long running = 0;
        int best = 0;
        for (int j = 1; j <= n; j++) {
            running += nums[j - 1];
            long target = running - k;
            int lo = 0, hi = j;  // first i in [0, j) with maxima[i] >= target, or j if none
            while (lo < hi) {
                int mid = (lo + hi) >>> 1;
                if (maxima[mid] >= target) hi = mid;
                else lo = mid + 1;
            }
            if (lo < j) best = Math.max(best, j - lo);
            maxima[j] = Math.max(maxima[j - 1], running);
        }
        return best;
    }
}
