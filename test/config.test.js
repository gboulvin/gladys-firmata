import { test } from 'node:test';
import assert from 'node:assert/strict';
import { normalizeConfig } from '../src/config.js';
import { parsePins } from '../src/pins.js';

test('parsePins keeps valid, unique pins in order', () => {
  assert.deepEqual(parsePins('13, 7;8  7 x 300 -1 2.5'), [13, 7, 8]);
  assert.deepEqual(parsePins(undefined), []);
  assert.deepEqual(parsePins('0 15 16', 15), [0, 15]);
});

test('normalizeConfig applies the defaults', () => {
  const config = normalizeConfig();
  assert.equal(config.host, '');
  assert.equal(config.port, 3030);
  assert.equal(config.input_pullup, false);
  assert.deepEqual([config.outputs, config.pwm, config.inputs, config.analog], [[], [], [], []]);
});

test('normalizeConfig parses the form values and gives a pin a single role', () => {
  const config = normalizeConfig({
    host: ' 192.168.1.50 ',
    port: '4000',
    digital_outputs: '13',
    pwm_outputs: '13, 9',
    digital_inputs: '9, 2',
    analog_inputs: '0, 1, 99',
    input_pullup: true,
  });
  assert.equal(config.host, '192.168.1.50');
  assert.equal(config.port, 4000);
  assert.equal(config.input_pullup, true);
  assert.deepEqual(config.outputs, [13]);
  assert.deepEqual(config.pwm, [9]);
  assert.deepEqual(config.inputs, [2]);
  assert.deepEqual(config.analog, [0, 1]);
});

test('normalizeConfig falls back to the default port when it is invalid', () => {
  assert.equal(normalizeConfig({ port: 'abc' }).port, 3030);
  assert.equal(normalizeConfig({ port: 70000 }).port, 3030);
});
