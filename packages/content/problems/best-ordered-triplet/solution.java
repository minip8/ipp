import java.util.*;

class Solution {
    public long bestTripletValue(int[] nums) {
        long best = 0, maxI = 0, maxDiff = 0;
        for (long x : nums) {
            best = Math.max(best, maxDiff * x);     // x as k
            maxDiff = Math.max(maxDiff, maxI - x);  // x as j
            maxI = Math.max(maxI, x);               // x as i
        }
        return best;
    }
}
