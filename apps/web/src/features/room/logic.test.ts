import { describe, expect, it } from 'vitest';
import { firstWatch, type Person, type RoomWatch, watchRoom } from './logic';

const casey = (here: boolean): Person => ({ userId: 'c', name: 'Casey', owner: false, here });
const S = 1000;

function room(start: Person[]) {
  let watch: RoomWatch = firstWatch(0);
  const news: string[] = [];
  const see = (atSec: number, people: Person[]) => {
    const r = watchRoom(watch, people, atSec * S);
    watch = r.next;
    news.push(...r.news);
    return r.lookAgainAt;
  };
  see(0, start);
  const reconnect = () => {
    watch = { ...watch, dropped: new Map(), settledAt: null };
  };
  return { see, news, reconnect };
}

describe('watchRoom', () => {
  it('does not announce those already there, nor a blink of the connection', () => {
    const r = room([casey(false)]);
    r.see(1, [casey(true)]);
    expect(r.see(60, [casey(false)])).toBe(65 * S);
    r.see(63, [casey(true)]);
    r.see(66, [casey(true)]);
    expect(r.news).toEqual([]);
  });

  it('says once that someone dropped, and once that they are back', () => {
    const r = room([casey(true)]);
    r.see(60, [casey(false)]);
    r.see(65, [casey(false)]);
    r.see(66, [casey(false)]);
    r.see(90, [casey(true)]);
    r.see(91, [casey(true)]);
    expect(r.news).toEqual(['Casey disconnected', 'Casey is back']);
  });

  it('announces someone new once, before their editor has connected', () => {
    const r = room([]);
    r.see(60, [casey(false)]);
    r.see(66, [casey(false)]);
    r.see(70, [casey(true)]);
    r.see(80, []);
    expect(r.news).toEqual(['Casey joined', 'Casey left the room']);
  });

  it('gives everyone time to return after a break of our own', () => {
    const r = room([casey(true)]);
    r.reconnect();
    r.see(60, [casey(false)]);
    r.see(75, [casey(true)]);
    expect(r.news).toEqual([]);
    r.reconnect();
    r.see(100, [casey(false)]);
    r.see(120, [casey(false)]);
    expect(r.news).toEqual(['Casey disconnected']);
  });
});
