import java.util.*;

class Solution {
    public int minKnightMoves(int n, int[] knight, int[] target, int[] bishop) {
        int br = bishop[0], bc = bishop[1];
        int[] dist = new int[2 * n * n];  // index (r * n + c) * 2 + captured
        Arrays.fill(dist, -1);
        int[] queue = new int[2 * n * n];
        int head = 0, tail = 0;
        int start = (knight[0] * n + knight[1]) * 2;
        dist[start] = 0;
        queue[tail++] = start;
        int[] dr = {1, 2, 2, 1, -1, -2, -2, -1}, dc = {2, 1, -1, -2, -2, -1, 1, 2};
        while (head < tail) {
            int s = queue[head++];
            int captured = s & 1, r = (s >> 1) / n, c = (s >> 1) % n;
            if (r == target[0] && c == target[1]) return dist[s];
            for (int k = 0; k < 8; k++) {
                int nr = r + dr[k], nc = c + dc[k];
                if (nr < 0 || nr >= n || nc < 0 || nc >= n) continue;
                boolean onBishop = nr == br && nc == bc;
                if (captured == 0 && !onBishop && Math.abs(nr - br) == Math.abs(nc - bc)) continue;
                int ns = (nr * n + nc) * 2 + (captured == 1 || onBishop ? 1 : 0);
                if (dist[ns] < 0) {
                    dist[ns] = dist[s] + 1;
                    queue[tail++] = ns;
                }
            }
        }
        return -1;
    }
}
