import java.util.*;

class Solution {
    private static int complete(int a, int b) {
        int c = 0, place = 1;
        for (int i = 0; i < 4; i++, a /= 3, b /= 3, place *= 3) c += ((6 - a % 3 - b % 3) % 3) * place;
        return c;
    }

    public long countSets(String[] cards) {
        String[][] names = {{"1", "2", "3"}, {"red", "green", "purple"}, {"solid", "striped", "empty"}, {"diamond", "oval", "squiggle"}};
        int[] place = {1, 3, 9, 27};
        Map<String, Integer> value = new HashMap<>();  // word -> its contribution to the code
        for (int a = 0; a < 4; a++)
            for (int v = 0; v < 3; v++) value.put(names[a][v], v * place[a]);
        long[] cnt = new long[81];
        for (String card : cards) {
            int code = 0;
            for (String word : card.split(" ")) code += value.get(word);
            cnt[code]++;
        }
        long total = 0;
        for (int a = 0; a < 81; a++) total += cnt[a] * (cnt[a] - 1) * (cnt[a] - 2) / 6;
        for (int a = 0; a < 81; a++)
            for (int b = a + 1; b < 81; b++) {
                int c = complete(a, b);
                if (c > b) total += cnt[a] * cnt[b] * cnt[c];
            }
        return total;
    }
}
