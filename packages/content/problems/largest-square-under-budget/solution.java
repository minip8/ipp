import java.util.*;

class Solution {
    public int largestSquare(int[][] cost, int budget) {
        int m = cost.length, n = cost[0].length;
        long[][] P = new long[m + 1][n + 1];
        for (int r = 0; r < m; r++)
            for (int c = 0; c < n; c++) P[r + 1][c + 1] = P[r][c + 1] + P[r + 1][c] - P[r][c] + cost[r][c];
        int lo = 0, hi = Math.min(m, n);
        while (lo < hi) {
            int mid = (lo + hi + 1) / 2;
            if (fits(P, m, n, mid, budget)) lo = mid;
            else hi = mid - 1;
        }
        return lo;
    }

    private static boolean fits(long[][] P, int m, int n, int L, long budget) {
        for (int r = 0; r + L <= m; r++)
            for (int c = 0; c + L <= n; c++)
                if (P[r + L][c + L] - P[r][c + L] - P[r + L][c] + P[r][c] <= budget) return true;
        return false;
    }
}
