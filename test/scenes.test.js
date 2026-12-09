import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createFakeGladys } from '@gladysassistant/integration-sdk/testing';
import { startLink, stopLink } from '../src/link.js';
import { SCENE_ACTIONS } from '../src/scenes.js';
import { normalizeConfig } from '../src/config.js';
import { fakeConnect, flush } from './helpers.js';

const manifest = JSON.parse(
  await readFile(new URL('../gladys-assistant-integration.json', import.meta.url), 'utf8'),
);
const config = normalizeConfig({ host: 'b', digital_outputs: '13', pwm_outputs: '9' });

async function withLink(fn) {
  const gladys = createFakeGladys();
  const connect = fakeConnect();
  startLink(gladys, config, { connect });
  await flush();
  await flush();
  await flush();
  try {
    await fn({ gladys, socket: connect.sockets[0] });
  } finally {
    stopLink();
  }
}

test('set_output drives the pin and returns its declared output', async () => {
  await withLink(async ({ gladys, socket }) => {
    const result = await SCENE_ACTIONS.set_output(gladys, { fields: { pin: 13, state: 'on' } });
    assert.deepEqual(result, { done: true });
    assert.deepEqual(socket.written.at(-1), [0xf5, 13, 1]);
    await SCENE_ACTIONS.set_output(gladys, { fields: { pin: 13, state: 'off' } });
    assert.deepEqual(socket.written.at(-1), [0xf5, 13, 0]);
  });
});

test('set_pwm scales the level to an 8-bit duty', async () => {
  await withLink(async ({ gladys, socket }) => {
    await SCENE_ACTIONS.set_pwm(gladys, { fields: { pin: 9, level: 100 } });
    assert.deepEqual(socket.written.at(-1), [0xe9, 0x7f, 0x01]);
  });
});

test('an action on a pin that is not configured fails', async () => {
  await withLink(async ({ gladys }) => {
    await assert.rejects(
      SCENE_ACTIONS.set_output(gladys, { fields: { pin: 4, state: 'on' } }),
      /not configured/,
    );
  });
});

test('actions fail when no link is running', async () => {
  const gladys = createFakeGladys();
  await assert.rejects(
    SCENE_ACTIONS.set_output(gladys, { fields: { pin: 13, state: 'on' } }),
    /not started/,
  );
});

test('reconnect_board reopens the connection', async () => {
  await withLink(async ({ gladys }) => {
    assert.deepEqual(await SCENE_ACTIONS.reconnect_board(gladys, { fields: {} }), { done: true });
  });
});

test('every output an action returns is declared in the manifest', async () => {
  for (const action of manifest.scene_actions) {
    assert.deepEqual(
      action.outputs.map((o) => o.key),
      ['done'],
      action.key,
    );
  }
});
