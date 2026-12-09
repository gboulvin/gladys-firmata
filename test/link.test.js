import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createFakeGladys } from '@gladysassistant/integration-sdk/testing';
import { createLink, getLink, startLink, stopLink, testConnection } from '../src/link.js';
import { board } from '../src/devices/board.js';
import { normalizeConfig } from '../src/config.js';
import { fakeConnect, flush } from './helpers.js';

const config = normalizeConfig({
  host: 'board.local',
  digital_outputs: '13',
  pwm_outputs: '9',
  digital_inputs: '2, 3',
  analog_inputs: '0',
});

async function started(options = {}) {
  const gladys = createFakeGladys();
  const connect = fakeConnect();
  const link = createLink(gladys, options.config ?? config, { connect, ...options });
  link.start();
  await flush();
  await flush();
  await flush();
  return { gladys, connect, link, socket: connect.sockets[0] };
}

const featureId = (gladys, key) => gladys.externalIds('firmata-board', 'board').feature(key);

test('the link sets the pins up once the board answers', async () => {
  const { gladys, link, socket } = await started();
  assert.equal(link.status().connected, true);
  assert.equal(link.status().firmware.name, 'Fi');
  const written = socket.written;
  assert.ok(
    written.some((m) => m[0] === 0xf4 && m[1] === 13 && m[2] === 1),
    'D13 output',
  );
  assert.ok(
    written.some((m) => m[0] === 0xf4 && m[1] === 9 && m[2] === 3),
    'D9 PWM',
  );
  assert.ok(
    written.some((m) => m[0] === 0xf4 && m[1] === 2 && m[2] === 0),
    'D2 input',
  );
  assert.ok(
    written.some((m) => m[0] === 0xd0 && m[1] === 1),
    'port 0 reported',
  );
  assert.ok(
    written.some((m) => m[0] === 0xc0 && m[1] === 1),
    'A0 reported',
  );
  assert.equal(gladys.fake.connectionStatus.connected, true);
  link.stop();
});

test('input pull-ups are enabled on request', async () => {
  const { socket, link } = await started({
    config: normalizeConfig({ ...config, host: 'x', digital_inputs: '2', input_pullup: true }),
  });
  assert.ok(socket.written.some((m) => m[0] === 0xf4 && m[1] === 2 && m[2] === 11));
  link.stop();
});

test('a digital input publishes its state, and fires a trigger only on a change', async () => {
  const { gladys, link, socket } = await started();
  socket.emit('data', Buffer.from([0x90, 0b0000100, 0])); // D2 high, D3 low
  await flush();
  assert.equal(gladys.fake.lastState(featureId(gladys, 'in2')), 1);
  assert.equal(gladys.fake.lastState(featureId(gladys, 'in3')), 0);
  assert.deepEqual(
    gladys.fake.sceneEvents.filter((e) => e.key === 'input_changed'),
    [],
    'the first report is not a change',
  );
  socket.emit('data', Buffer.from([0x90, 0b0000100, 0]));
  socket.emit('data', Buffer.from([0x90, 0b0000000, 0])); // D2 low
  await flush();
  const events = gladys.fake.sceneEvents.filter((e) => e.key === 'input_changed');
  assert.equal(events.length, 1);
  assert.equal(events[0].data.pin, 2);
  assert.equal(events[0].data.state, 'low');
  assert.equal(events[0].data.device, board.deviceExternalId(gladys));
  link.stop();
});

test('an analog input is published with a dead band and a rate limit', async () => {
  let clock = 0;
  const { gladys, link, socket } = await started({ now: () => clock });
  const reading = (value) => Buffer.from([0xe0, value & 0x7f, value >> 7]);
  const published = () =>
    gladys.fake.states.filter((s) => s.device_feature_external_id === featureId(gladys, 'a0'));
  socket.emit('data', reading(500));
  await flush();
  assert.equal(published().length, 1);
  clock = 2000;
  socket.emit('data', reading(501)); // within the dead band
  clock = 2100;
  socket.emit('data', reading(520)); // moved
  await flush();
  assert.equal(published().length, 2);
  clock = 2200;
  socket.emit('data', reading(700)); // moved, but too soon
  await flush();
  assert.equal(published().length, 2);
  clock = 80_000;
  socket.emit('data', reading(521)); // small, but a minute went by
  await flush();
  assert.equal(published().length, 3);
  link.stop();
});

test('commands drive the pins and publish the new state', async () => {
  const { gladys, link, socket } = await started();
  socket.written.length = 0;
  link.setOutput(13, true);
  link.setPwm(9, 50);
  assert.deepEqual(socket.written, [
    [0xf5, 13, 1],
    [0xe9, 0x00, 0x01],
  ]);
  await flush();
  assert.equal(gladys.fake.lastState(featureId(gladys, 'out13')), 1);
  assert.equal(gladys.fake.lastState(featureId(gladys, 'pwm9')), 50);
  assert.throws(() => link.setOutput(5, true), /not configured/);
  assert.throws(() => link.setPwm(13, 10), /not configured/);
  link.stop();
});

test('commands fail while the board is not connected', () => {
  const link = createLink(createFakeGladys(), config, { connect: fakeConnect() });
  assert.throws(() => link.setOutput(13, true), /not connected/);
});

test('onSetValue routes a feature command to the link', async () => {
  const gladys = createFakeGladys();
  const connect = fakeConnect();
  startLink(gladys, config, { connect });
  await flush();
  await flush();
  await flush();
  const [device] = (await import('../src/devices/index.js')).buildDiscoveredDevices(gladys, config);
  const feature = (key) => device.features.find((f) => f.external_id === featureId(gladys, key));
  await board.onSetValue(gladys, { feature: feature('out13'), value: 1, config });
  await board.onSetValue(gladys, { feature: feature('pwm9'), value: 100, config });
  await assert.rejects(
    board.onSetValue(gladys, { feature: feature('in2'), value: 1, config }),
    /read-only/,
  );
  assert.deepEqual(connect.sockets[0].written.slice(-2), [
    [0xf5, 13, 1],
    [0xe9, 0x7f, 0x01],
  ]);
  stopLink();
  assert.equal(getLink(), null);
});

test('the link retries with a back-off and reports the connection events', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const gladys = createFakeGladys();
  const connect = fakeConnect();
  const link = createLink(gladys, config, { connect });
  link.start();
  await flush();
  await flush();
  await flush();
  assert.equal(link.status().connected, true);

  connect.sockets[0].emit('close'); // the board drops
  await flush();
  assert.equal(link.status().connected, false);
  assert.equal(gladys.fake.connectionStatus.connected, false);
  assert.equal(connect.sockets.length, 1);

  t.mock.timers.tick(5000);
  await flush();
  await flush();
  await flush();
  assert.equal(connect.sockets.length, 2, 'reconnected after 5 s');
  assert.equal(link.status().connected, true);
  const states = gladys.fake.sceneEvents
    .filter((e) => e.key === 'board_connection_changed')
    .map((e) => e.data.state);
  assert.deepEqual(states, ['connected', 'disconnected', 'connected']);
  link.stop();
});

test('reconnect opens a fresh connection right away', async () => {
  const { link, connect } = await started();
  link.reconnect();
  await flush();
  await flush();
  await flush();
  assert.equal(connect.sockets.length, 2);
  assert.equal(link.status().connected, true);
  link.stop();
});

test('without an address the link reports it and opens nothing', async () => {
  const gladys = createFakeGladys();
  const connect = fakeConnect();
  createLink(gladys, normalizeConfig(), { connect }).start();
  await flush();
  assert.equal(connect.sockets.length, 0);
  assert.equal(gladys.fake.connectionStatus.connected, false);
});

test('testConnection reports the firmware, or why it failed', async () => {
  assert.match(
    (await testConnection(config, { connect: fakeConnect() })).en,
    /Board found: Fi 2\.5/,
  );
  assert.match((await testConnection(normalizeConfig())).en, /Set the address/);
  const silent = fakeConnect({ answer: false });
  const result = testConnection(config, { connect: silent });
  await flush();
  silent.sockets[0].emit('error', new Error('ECONNREFUSED'));
  assert.match((await result).fr, /ECONNREFUSED/);
});
