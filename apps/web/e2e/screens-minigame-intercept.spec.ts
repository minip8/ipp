/**
 * Visual review screenshots for Intercept: the setup, the run (the countdown, a ball waiting
 * with its practice shot, a ball moving, a ball behind its cover with the shot in flight, the
 * meeting of a hit and of a miss) and the results. Run with
 * SCREENS=1 playwright test screens-minigame-intercept.
 */
import { INTERCEPT_FEEDBACK_MS } from '@ipp/contracts';
import { test } from '@playwright/test';
import {
  currentBall,
  idealMs,
  initRun,
  type RunState,
  resolveMs,
  runReducer,
} from '../src/features/minigames/intercept/logic';
import { COUNTDOWN_MS } from '../src/features/minigames/shell/logic';
import { setup, shoot } from './helpers';
import { gamePath, pauseClock, rememberMode } from './minigame-helpers';

test.skip(!process.env.SCREENS, 'set SCREENS=1 to capture screenshots');

const WIDTHS = (process.env.SCREEN_WIDTHS ?? '1440,390').split(',').map(Number);
const SEED = 2024;
const FRAME = 20;

for (const width of WIDTHS) {
  test.describe(`intercept at ${width}px`, () => {
    test.use({ viewport: { width, height: width < 600 ? 844 : 900 } });

    test('setup, run and results', async ({ page }) => {
      await page.clock.install();
      await setup(page, (b) => b.minigames.clear());
      await rememberMode(page, 'intercept', 'covered');
      await page.goto(gamePath('intercept', SEED));
      await page.getByTestId('mg-rules').waitFor();
      await shoot(page, 'mg-intercept-setup', { fullPage: true });

      await pauseClock(page);
      await page.getByRole('button', { name: 'Start' }).click();
      await shoot(page, 'mg-intercept-countdown');

      // The run in the reducer, to know when each ball moves and when to fire.
      let t = COUNTDOWN_MS;
      let sim: RunState = runReducer(initRun('covered', SEED, 0), { type: 'tick', now: t });
      const until = async (at: number) => {
        await page.clock.runFor(at - t);
        t = at;
        sim = runReducer(sim, { type: 'tick', now: t });
      };
      const ball = () => {
        const b = currentBall(sim);
        if (!b) throw new Error('no ball');
        return b;
      };
      const fire = async () => {
        await page.keyboard.press('Space');
        sim = runReducer(sim, { type: 'fire', now: t });
      };

      await page.clock.runFor(COUNTDOWN_MS);
      // The practice shot halfway along its line.
      await until(t + 300 + Math.round(ball().shotMs / 2));
      await shoot(page, 'mg-intercept-ready');
      await until(sim.motionAt + 600);
      await shoot(page, 'mg-intercept-moving');
      // Fired at the moment, the ball behind its cover and the shot in flight.
      let b = ball();
      await until(sim.motionAt + idealMs(b));
      await fire();
      await until(t + Math.round(b.shotMs / 2));
      await shoot(page, 'mg-intercept-covered');
      await until(sim.motionAt + resolveMs(b, sim.fireMs) + FRAME);
      await shoot(page, 'mg-intercept-hit');

      // A few more, early and late, the second shown at its meeting.
      for (const [i, offset] of [-160, 120, -40, 60, 10, -90, 200].entries()) {
        await until(sim.phaseAt + INTERCEPT_FEEDBACK_MS + FRAME);
        b = ball();
        await until(sim.motionAt + idealMs(b) + offset);
        await fire();
        await until(sim.motionAt + resolveMs(b, sim.fireMs) + FRAME);
        if (i === 0) await shoot(page, 'mg-intercept-early');
        if (i === 1) await shoot(page, 'mg-intercept-late');
      }
      await page.getByTestId('mg-stop').click();
      await page.getByTestId('mg-results').waitFor();
      await page.clock.resume();
      await page.getByTestId('mg-save').getByText('Saved').waitFor();
      await shoot(page, 'mg-intercept-results', { fullPage: true });
    });
  });
}
