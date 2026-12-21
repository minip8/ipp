import java.util.*;

class Solution {
    public int largestGroup(int[] nums) {
        int best = 0;
        for (int b = 0; b < 31; b++) {
            int count = 0;
            for (int x : nums) count += (x >> b) & 1;
            best = Math.max(best, count);
        }
        return best;
    }
}
