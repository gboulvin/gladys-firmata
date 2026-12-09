import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createFakeGladys } from '@gladysassistant/integration-sdk/testing';
import { startLink, stopLink } from '../src/link.js';
import { WIDGETS, refreshWidgets } from '../src/widgets.js';
import { normalizeConfig } from '../src/config.js';
import { fakeConnect, flush } from './helpers.js';

const config = normalizeConfig({
  host: 'b',
  digital_outputs: '13',
  digital_inputs: '2',
  analog_inputs: '0',
});
const widget = WIDGETS.board_status;

test('the widget shows a disconnected board when no link runs', async () => {
  const gladys = createFakeGladys();
  const content = await widget.get(gladys, { config });
  const status = content.components.find((c) => c.type === 'status');
  assert.equal(status.items[0].value.en, 'Disconnected');
  assert.equal(content.components.filter((c) => c.type === 'value').length, 3);
});

test('the widget shows the connection and firmware of a live board', async () => {
  const gladys = createFakeGladys();
  startLink(gladys, config, { connect: fakeConnect() });
  await flush();
  await flush();
  await flush();
  const content = await widget.get(gladys, { config });
  const status = content.components.find((c) => c.type === 'status');
  assert.equal(status.items[0].value.en, 'Connected');
  assert.equal(status.items[1].value, 'Fi 2.5');
  stopLink();
});

test('the reconnect button reopens the link, and an unknown action throws', async () => {
  const gladys = createFakeGladys();
  const connect = fakeConnect();
  startLink(gladys, config, { connect });
  await flush();
  await flush();
  await flush();
  const toast = await widget.action(gladys, { actionKey: 'reconnect', config });
  assert.match(toast.en, /Reconnecting/);
  await assert.rejects(widget.action(gladys, { actionKey: 'nope', config }), /Unknown/);
  stopLink();
  await assert.rejects(widget.action(gladys, { actionKey: 'reconnect', config }), /not started/);
});

test('refreshWidgets nudges every widget', () => {
  refreshWidgets(createFakeGladys());
});
