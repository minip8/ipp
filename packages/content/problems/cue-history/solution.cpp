#include <bits/stdc++.h>
using namespace std;

class CueHistory {
    vector<string> done, undone;

public:
    vector<string> run(string cue) {
        done.push_back(cue);
        undone.clear();
        return done;
    }

    vector<string> undo() {
        if (!done.empty()) {
            undone.push_back(done.back());
            done.pop_back();
        }
        return done;
    }

    vector<string> redo() {
        if (!undone.empty()) {
            done.push_back(undone.back());
            undone.pop_back();
        }
        return done;
    }
};
