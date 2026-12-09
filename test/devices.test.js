import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createFakeGladys } from '@gladysassistant/integration-sdk/testing';
import {
  DEVICE_BLUEPRINTS,
  buildDiscoveredDevices,
  findBlueprintByDevice,
} from '../src/devices/index.js';
import { board } from '../src/devices/board.js';
import { createLink } from '../src/link.js';
import { normalizeConfig } from '../src/config.js';

const config = normalizeConfig({
  host: 'board.local',
  digital_outputs: '13, 7',
  pwm_outputs: '9',
  digital_inputs: '2',
  analog_inputs: '0',
});

test('a board with no pin configured publishes no device', () => {
  assert.deepEqual(buildDiscoveredDevices(createFakeGladys(), normalizeConfig()), []);
});

test('one device holds a feature per configured pin', () => {
  const gladys = createFakeGladys();
  const [device] = buildDiscoveredDevices(gladys, config);
  assert.equal(device.features.length, 5);
  const byId = (key) =>
    device.features.find(
      (f) => f.external_id === gladys.externalIds('firmata-board', 'board').feature(key),
    );
  assert.equal(byId('out13').read_only, false);
  assert.equal(byId('pwm9').max, 100);
  assert.equal(byId('in2').read_only, true);
  assert.equal(byId('a0').max, 1023);
});

test('Gladys accepts the discovery payload', async () => {
  const gladys = createFakeGladys();
  await gladys.publishDiscoveredDevices(buildDiscoveredDevices(gladys, config));
  assert.equal(gladys.fake.discoveredDevices.length, 1);
});

test('every feature carries the columns Gladys needs to create it', () => {
  for (const device of buildDiscoveredDevices(createFakeGladys(), config)) {
    for (const feature of device.features) {
      const where = feature.external_id;
      assert.ok(typeof feature.name === 'string' && feature.name.length > 0, `${where}: name`);
      assert.ok(Number.isFinite(feature.min), `${where}: min`);
      assert.ok(Number.isFinite(feature.max), `${where}: max`);
      assert.ok(feature.min <= feature.max, `${where}: min <= max`);
      assert.equal(typeof feature.read_only, 'boolean', `${where}: read_only`);
      assert.equal(typeof feature.has_feedback, 'boolean', `${where}: has_feedback`);
    }
  }
});

test('feature external_ids are unique and stable across config changes', () => {
  const gladys = createFakeGladys();
  const ids = buildDiscoveredDevices(gladys, config)[0].features.map((f) => f.external_id);
  assert.equal(new Set(ids).size, ids.length);
  const moved = normalizeConfig({ ...config, host: 'other.local', digital_outputs: '13' });
  const [device] = buildDiscoveredDevices(gladys, moved);
  assert.ok(ids.includes(device.features[0].external_id), 'the host is not part of the ids');
  assert.equal(device.external_id, board.deviceExternalId(gladys));
});

test('findBlueprintByDevice routes an external_id to its blueprint', () => {
  const gladys = createFakeGladys();
  for (const bp of DEVICE_BLUEPRINTS) {
    assert.equal(findBlueprintByDevice(gladys, { external_id: bp.deviceExternalId(gladys) }), bp);
  }
  assert.equal(findBlueprintByDevice(gladys, { external_id: 'nope' }), undefined);
});

test('onSetValue refuses a command when no link is running', async () => {
  const gladys = createFakeGladys();
  const [device] = buildDiscoveredDevices(gladys, config);
  await assert.rejects(
    board.onSetValue(gladys, { feature: device.features[0], value: 1, config }),
    /not started/,
  );
});

test('createLink is usable without starting a connection', () => {
  const link = createLink(createFakeGladys(), config);
  assert.equal(link.status().connected, false);
});
