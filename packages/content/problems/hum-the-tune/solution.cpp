#include <bits/stdc++.h>
using namespace std;

class Solution {
public:
    int countPlaces(vector<int>& notes, vector<int>& hum) {
        int m = hum.size();
        vector<int> fall(m);  // fall[j]: longest proper prefix of hum[0..j] that is also its suffix
        for (int j = 1, k = 0; j < m; j++) {
            while (k && hum[j] != hum[k]) k = fall[k - 1];
            if (hum[j] == hum[k]) k++;
            fall[j] = k;
        }
        int places = 0;
        for (size_t i = 1, k = 0; i < notes.size(); i++) {
            int step = (notes[i] > notes[i - 1]) - (notes[i] < notes[i - 1]);
            while (k && hum[k] != step) k = fall[k - 1];
            if (hum[k] == step) k++;
            if ((int)k == m) {
                places++;
                k = fall[k - 1];
            }
        }
        return places;
    }
};
