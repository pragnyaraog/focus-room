import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
import { after, before, test } from 'node:test';
import { openFixtures, ok } from './fixtures.mjs';

const app = 'http://127.0.0.1:3000';
const api = 'http://127.0.0.1:54321';
const tools = process.env.FOCUSROOM_BROWSER_TOOLS;
assert.ok(tools, 'Set FOCUSROOM_BROWSER_TOOLS to the isolated Playwright installation directory.');
const { chromium } = createRequire(resolve(tools, 'package.json'))('playwright');
let browser;

before(async () => {
  browser = await chromium.launch({
    headless: process.env.FOCUSROOM_PHASE4_HEADED !== '1',
    args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream',
      '--auto-select-tab-capture-source-by-title=FocusRoom Phase 4 Share',
      '--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1'],
  });
});
after(async () => browser?.close());

async function scenario(run) {
  const fx = openFixtures();
  const contexts = [];
  try {
    async function tab(name) {
      const user = await fx.user(name);
      const context = await browser.newContext({ permissions: ['camera', 'microphone'], viewport: { width: 1440, height: 940 } });
      contexts.push(context);
      await context.addInitScript(() => {
        const Native = window.RTCPeerConnection;
        window.phase4Peers = [];
        window.RTCPeerConnection = class extends Native {
          constructor(...args) { super(...args); window.phase4Peers.push(this); }
        };
        window.phase4Tracks = [];
        for (const key of ['getUserMedia', 'getDisplayMedia']) {
          const method = navigator.mediaDevices[key].bind(navigator.mediaDevices);
          navigator.mediaDevices[key] = async (...args) => {
            const stream = await method(...args);
            window.phase4Tracks.push(...stream.getTracks());
            return stream;
          };
        }
      });
      const page = await context.newPage();
      await page.goto(app + '/login');
      await page.getByLabel('Email address', { exact: true }).fill(user.email);
      await page.getByLabel('Password', { exact: true }).fill(user.password);
      await page.getByRole('button', { name: 'Sign in', exact: true }).click();
      await page.waitForURL(app + '/dashboard');
      return { user, context, page };
    }
    await run(fx, tab);
  } finally {
    await Promise.all(contexts.map((context) => context.close()));
    await fx.cleanup();
  }
}

async function enter(page, id) {
  await page.goto(app + '/study-rooms/' + id);
  await page.getByRole('heading', { name: 'Room media' }).waitFor();
  await page.getByText('Connected', { exact: true }).waitFor();
}
const media = (page) => page.getByRole('button', { name: 'Join media with devices off' }).click();

async function inbound(page, count) {
  await page.waitForFunction(async (expected) => {
    const peers = window.phase4Peers.filter(({ connectionState }) => connectionState === 'connected');
    if (peers.length !== expected) return false;
    for (const peer of peers) {
      const stats = [...(await peer.getStats()).values()];
      for (const kind of ['audio', 'video']) {
        if (!stats.some((stat) => stat.type === 'inbound-rtp' && stat.kind === kind && stat.bytesReceived > 0)) return false;
        if (!peer.getReceivers().some(({ track }) => track.kind === kind && track.readyState === 'live' && !track.muted)) return false;
      }
    }
    return true;
  }, count);
}

test('public room creation, three-party audio and video, screen track, moderation and cleanup', { timeout: 180000 }, async () => {
  await scenario(async (fx, tab) => {
    const host = await tab('Phase Four Host');
    const member = await tab('Phase Four Member');
    const third = await tab('Phase Four Third');
    const name = 'Phase four ' + randomUUID();
    await host.page.goto(app + '/study-rooms/new');
    await host.page.getByPlaceholder('e.g., Study Session Review').fill(name);
    await host.page.locator('form select').first().selectOption('Mathematics');
    await host.page.getByPlaceholder('Describe what you\'ll study, who can join, and any prerequisites…').fill('Isolated collaboration fixture');
    await host.page.getByRole('button', { name: 'Create Study Room' }).click();
    await host.page.waitForURL(app + '/study-rooms');
    const room = ok(await fx.admin.from('study_rooms').select('id').eq('name', name).eq('created_by', host.user.id).single());
    fx.rooms.push(room.id);
    await Promise.all([host, member, third].map(({ page }) => enter(page, room.id)));
    await Promise.all([host, member].map(async ({ page }) => {
      await media(page);
      await page.getByRole('button', { name: 'Enable microphone' }).click();
      await page.getByRole('button', { name: 'Mute microphone' }).waitFor();
      await page.getByRole('button', { name: 'Enable camera' }).click();
      await page.getByRole('button', { name: 'Disable camera' }).waitFor();
    }));
    await Promise.all([inbound(host.page, 1), inbound(member.page, 1)]);
    await media(third.page);
    await third.page.getByRole('button', { name: 'Enable microphone' }).click();
    await third.page.getByRole('button', { name: 'Mute microphone' }).waitFor();
    await third.page.getByRole('button', { name: 'Enable camera' }).click();
    await third.page.getByRole('button', { name: 'Disable camera' }).waitFor();
    await Promise.all([host, member, third].map(({ page }) => inbound(page, 2)));
    await host.page.getByRole('button', { name: 'Mute microphone' }).click();
    await host.page.getByRole('button', { name: 'Enable microphone' }).waitFor();
    await host.page.getByRole('button', { name: 'Disable camera' }).click();
    await host.page.getByRole('button', { name: 'Enable camera' }).waitFor();
    assert.equal(await host.page.evaluate(() => window.phase4Tracks.every((track) => !track.enabled)), true);

    const source = await host.context.newPage();
    await source.goto(app + '/login');
    await source.evaluate(() => {
      document.title = 'FocusRoom Phase 4 Share';
      document.body.replaceChildren();
      document.body.style.cssText = 'background: rgb(0, 230, 0) !important';
    });
    await host.page.bringToFront();
    await host.page.getByRole('button', { name: 'Share screen', exact: true }).click();
    await host.page.getByRole('button', { name: 'Stop sharing' }).waitFor();
    await member.page.waitForFunction(() => {
      const player = document.querySelector('video[aria-label="Shared screen"]');
      if (!player?.videoWidth || !player.srcObject?.getVideoTracks().some((track) => track.readyState === 'live' && !track.muted)) return false;
      const canvas = document.createElement('canvas');
      canvas.width = canvas.height = 1;
      const context = canvas.getContext('2d');
      context.drawImage(player, player.videoWidth / 2, player.videoHeight / 2, 1, 1, 0, 0, 1, 1);
      const [red, green, blue] = context.getImageData(0, 0, 1, 1).data;
      return green > 150 && red < 80 && blue < 80;
    });
    await host.page.getByRole('button', { name: 'Stop sharing' }).click();
    await member.page.locator('video[aria-label="Shared screen"]').waitFor({ state: 'detached' });

    assert.equal(await member.page.getByText('Host controls', { exact: true }).isVisible(), false);
    const thirdMember = host.page.locator('#participants li').filter({ hasText: 'Phase Four Third' });
    await thirdMember.getByRole('button', { name: 'Make moderator' }).click();
    await thirdMember.getByText(/moderator · Online/).waitFor();
    host.page.once('dialog', (dialog) => dialog.accept());
    await thirdMember.getByRole('button', { name: 'Remove', exact: true }).click();
    await third.page.getByText('Disconnected', { exact: true }).waitFor();
    await third.page.waitForFunction(() => window.phase4Tracks.length > 0 &&
      window.phase4Tracks.every((track) => track.readyState === 'ended'));

    await member.page.evaluate(() => {
      window.addEventListener('pagehide', () => {
        const cleaned = window.phase4Tracks.length > 0 &&
          window.phase4Tracks.every((track) => track.readyState === 'ended') &&
          window.phase4Peers.every(({ connectionState }) => connectionState === 'closed');
        sessionStorage.setItem('phase4-cleanup-verified', String(cleaned));
      }, { once: true });
    });
    await member.page.getByRole('button', { name: 'Log out', exact: true }).click();
    await member.page.waitForURL((url) => url.pathname === '/login');
    assert.equal(await member.page.evaluate(() => sessionStorage.getItem('phase4-cleanup-verified')), 'true');
    await host.page.locator('#participants li').filter({ hasText: 'Phase Four Member' }).getByText(/Offline/).waitFor();
    await host.page.getByText('Host controls', { exact: true }).click();
    host.page.once('dialog', (dialog) => dialog.accept());
    await host.page.getByRole('button', { name: 'Close room', exact: true }).click();
    await host.page.waitForURL(app + '/study-rooms');
  });
});

test('two separate users join a newly created public room and a third sees accurate full capacity', { timeout: 90000 }, async () => {
  await scenario(async (fx, tab) => {
    const owner = await tab('Synthetic Capacity Owner');
    const member = await tab('Synthetic Capacity Member');
    const outsider = await tab('Synthetic Capacity Outsider');
    const name = 'Capacity check ' + randomUUID();
    const subject = 'Applied Number Theory ' + randomUUID().slice(0, 6);
    await owner.page.goto(app + '/study-rooms/new');
    await owner.page.getByPlaceholder('e.g., Study Session Review').fill(name);
    await owner.page.getByPlaceholder('Enter a subject or topic').fill(subject);
    await owner.page.getByPlaceholder("Describe what you'll study, who can join, and any prerequisites…").fill('Two-user capacity verification fixture');
    await owner.page.locator('form select').nth(1).selectOption('2');
    await owner.page.getByRole('button', { name: 'Create Study Room' }).click();
    await owner.page.waitForURL(app + '/study-rooms');
    const room = ok(await fx.admin.from('study_rooms').select('id').eq('name', name).eq('created_by', owner.user.id).single());
    fx.rooms.push(room.id);
    await owner.page.goto(app + '/dashboard');
    await owner.page.getByText(subject, { exact: true }).waitFor();

    await member.page.goto(app + '/study-rooms');
    await member.page.getByPlaceholder('Search rooms, subjects, or hosts...').fill(name);
    await member.page.getByRole('button', { name: 'Join Room', exact: true }).click();
    await member.page.waitForURL(app + '/study-rooms/' + room.id);
    const count = ok(await owner.user.client.rpc('focusroom_public_room_counts', { p_rooms: [room.id] }));
    assert.equal(count[0]?.member_count, 2);

    await outsider.page.goto(app + '/study-rooms');
    await outsider.page.getByRole('combobox').first().selectOption(subject);
    await outsider.page.getByPlaceholder('Search rooms, subjects, or hosts...').fill(name);
    await outsider.page.getByRole('button', { name: 'Room full', exact: true }).waitFor();
    assert.equal(await outsider.page.getByRole('button', { name: 'Room full', exact: true }).isDisabled(), true);
  });
});

test('friends can find profiles, accept requests, see live presence, and join an invited private room', { timeout: 120000 }, async () => {
  await scenario(async (fx, tab) => {
    const owner = await tab('Synthetic Friend Owner');
    const friend = await tab('Synthetic Friend Recipient');
    await owner.page.getByRole('button', { name: 'Invite friends' }).click();
    await owner.page.getByLabel('Find friends').fill('Synthetic Friend Recipient');
    await owner.page.getByRole('button', { name: 'Add', exact: true }).click();
    await friend.page.reload();
    await friend.page.getByText('Synthetic Friend Owner sent a request').waitFor();
    await friend.page.getByRole('button', { name: 'Accept request from Synthetic Friend Owner' }).click();
    await friend.page.getByRole('heading', { name: 'Friends Online' }).waitFor();
    await owner.page.reload();
    await owner.page.getByRole('button', { name: 'Invite friends' }).waitFor();
    await owner.page.getByText('Synthetic Friend Recipient', { exact: true }).waitFor();
    await owner.page.getByText('Online', { exact: true }).waitFor();

    const roomName = 'Friend invite ' + randomUUID();
    await owner.page.goto(app + '/study-rooms/new');
    await owner.page.getByPlaceholder('e.g., Study Session Review').fill(roomName);
    await owner.page.getByPlaceholder('Enter a subject or topic').fill('Friend invite subject');
    await owner.page.getByPlaceholder("Describe what you'll study, who can join, and any prerequisites…").fill('Private room invitation fixture');
    await owner.page.getByRole('button', { name: 'Private' }).click();
    await owner.page.getByRole('button', { name: 'Create Study Room' }).click();
    await owner.page.waitForURL(app + '/study-rooms');
    const room = ok(await fx.admin.from('study_rooms').select('id').eq('name', roomName).eq('created_by', owner.user.id).single());
    fx.rooms.push(room.id);

    await owner.page.goto(app + '/dashboard');
    await owner.page.getByRole('button', { name: 'Invite Synthetic Friend Recipient to a study room' }).click();
    await owner.page.getByLabel('Choose a room to invite this friend to').selectOption(room.id);
    await owner.page.getByText('Room invitation sent').waitFor();
    await friend.page.goto(app + '/study-rooms/invitation/' + room.id);
    await friend.page.getByRole('button', { name: 'Join study room' }).click();
    await friend.page.waitForURL(app + '/study-rooms/' + room.id);
    const members = ok(await fx.admin.from('room_members').select('user_id').eq('room_id', room.id));
    assert.ok(members.some((member) => member.user_id === friend.user.id));
  });
});

test('private admission, persistent board and chat, timer, and reconnect', { timeout: 150000 }, async () => {
  await scenario(async (fx, tab) => {
    const host = await tab('Board Host');
    const member = await tab('Board Member');
    const late = await tab('Board Late');
    const room = await fx.room(host.user, true);
    await member.page.goto(app + '/study-rooms/' + room.id);
    await member.page.getByRole('alert').filter({ hasText: /invitation code|unavailable/i }).waitFor();
    assert.equal(ok(await fx.admit(member.user, room, room.code)).status, 'admitted');
    await Promise.all([enter(host.page, room.id), enter(member.page, room.id)]);

    const canvas = host.page.getByLabel('Shared drawing surface');
    await canvas.scrollIntoViewIfNeeded();
    const box = await canvas.boundingBox();
    assert.ok(box);
    await host.page.mouse.move(box.x + box.width / 4, box.y + box.height / 4);
    await host.page.mouse.down();
    await host.page.mouse.move(box.x + box.width / 2, box.y + box.height / 2, { steps: 10 });
    await host.page.mouse.up();
    const pixels = (page) => page.waitForFunction(() => {
      const board = document.querySelector('canvas[aria-label="Shared drawing surface"]');
      return board?.getContext('2d').getImageData(0, 0, board.width, board.height).data.some((sample) => sample > 0);
    });
    await pixels(member.page);
    assert.equal(ok(await fx.admit(late.user, room, room.code)).status, 'admitted');
    await enter(late.page, room.id);
    await pixels(late.page);
    await host.page.getByRole('button', { name: 'Undo', exact: true }).click();
    await late.page.waitForFunction(() => {
      const board = document.querySelector('canvas[aria-label="Shared drawing surface"]');
      return board && !board.getContext('2d').getImageData(0, 0, board.width, board.height).data.some((sample) => sample > 0);
    });
    await host.page.getByRole('button', { name: 'Redo', exact: true }).click();
    await pixels(late.page);

    await host.page.getByRole('button', { name: 'Start focus' }).click();
    await member.page.getByText('focus · running', { exact: true }).waitFor();
    await host.page.getByRole('button', { name: 'Pause', exact: true }).click();
    await member.page.getByText('focus · paused', { exact: true }).waitFor();
    await host.page.getByRole('button', { name: 'Resume', exact: true }).click();
    await member.page.getByText('focus · running', { exact: true }).waitFor();

    await member.context.setOffline(true);
    const message = 'catch-up ' + randomUUID();
    await host.page.getByRole('textbox', { name: 'Room message' }).fill(message);
    await host.page.getByRole('button', { name: 'Send', exact: true }).click();
    await host.page.getByText(message, { exact: true }).waitFor();
    await member.context.setOffline(false);
    await member.page.getByText(message, { exact: true }).waitFor();
    assert.equal(await member.page.getByText(message, { exact: true }).count(), 1);
    await member.page.reload();
    await member.page.getByText('Connected', { exact: true }).waitFor();
    await member.page.getByText(message, { exact: true }).waitFor();
    await pixels(member.page);
    await member.page.getByText('focus · running', { exact: true }).waitFor();
  });
});
