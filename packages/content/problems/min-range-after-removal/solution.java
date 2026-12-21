import java.util.*;

class Solution {
    public int minRangeAfterRemoval(int[] nums, int k) {
        int n = nums.length;
        int[] preMin = new int[n + 1], preMax = new int[n + 1], sufMin = new int[n + 1], sufMax = new int[n + 1];
        preMin[0] = Integer.MAX_VALUE; preMax[0] = Integer.MIN_VALUE;
        sufMin[n] = Integer.MAX_VALUE; sufMax[n] = Integer.MIN_VALUE;
        for (int i = 0; i < n; i++) {
            preMin[i + 1] = Math.min(preMin[i], nums[i]);
            preMax[i + 1] = Math.max(preMax[i], nums[i]);
        }
        for (int i = n - 1; i >= 0; i--) {
            sufMin[i] = Math.min(sufMin[i + 1], nums[i]);
            sufMax[i] = Math.max(sufMax[i + 1], nums[i]);
        }
        int best = Integer.MAX_VALUE;
        for (int i = 0; i + k <= n; i++) {
            int hi = Math.max(preMax[i], sufMax[i + k]);
            int lo = Math.min(preMin[i], sufMin[i + k]);
            best = Math.min(best, hi - lo);
        }
        return best;
    }
}
