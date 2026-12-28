#include <bits/stdc++.h>
using namespace std;

class AdRotation {
    priority_queue<pair<int, int>> ads;  // (score, -id)
    optional<pair<int, int>> resting;    // the ad shown by the previous call

public:
    void add(int adId, int score) { ads.push({score, -adId}); }

    int next() {
        optional<pair<int, int>> shown;
        if (!ads.empty()) {
            shown = ads.top();
            ads.pop();
            shown->first--;
        }
        if (resting) ads.push(*resting);
        resting = shown;
        return shown ? -shown->second : -1;
    }
};
