#include <bits/stdc++.h>
using namespace std;

class ButtonPanel {
    struct Button {
        bool down = false;
        int against = 0;  // readings in a row that disagree with the state
        int heldAt = 0;   // the reading at which a button that is down becomes held
    };
    int steady, hold, now = 0;
    array<Button, 8> buttons;

public:
    ButtonPanel(int steady, int hold) : steady(steady), hold(hold) {}

    vector<int> sample(int levels) {
        now++;
        int pressed = 0, released = 0, held = 0;
        for (int b = 0; b < 8; b++) {
            Button& button = buttons[b];
            bool closed = levels >> b & 1;
            button.against = closed != button.down ? button.against + 1 : 0;
            if (button.against == steady) {
                button.against = 0;
                button.down = closed;
                (closed ? pressed : released) |= 1 << b;
                if (closed) button.heldAt = now + hold;
            } else if (button.down && now == button.heldAt) {
                held |= 1 << b;
            }
        }
        return {pressed, released, held};
    }
};
