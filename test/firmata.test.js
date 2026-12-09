import { test } from 'node:test';
import assert from 'node:assert/strict';
import { FirmataClient, PIN_MODE, createParser } from '../src/firmata.js';
import { fakeConnect, firmwareReport, flush } from './helpers.js';

test('the parser decodes digital, analog, version and firmware messages', () => {
  const messages = [];
  const feed = createParser((m) => messages.push(m));
  feed(Buffer.from([0x91, 0b0000100, 0x01])); // port 1, pin 2 high + bit 7
  feed(Buffer.from([0xe2, 0x7f, 0x07])); // channel 2, 1023
  feed(Buffer.from([0xf9, 2, 5]));
  feed(firmwareReport('Fi', 2, 6));
  assert.deepEqual(messages, [
    { type: 'digital', port: 1, mask: 0b100 | (1 << 7) },
    { type: 'analog', channel: 2, value: 1023 },
    { type: 'version', major: 2, minor: 5 },
    { type: 'firmware', major: 2, minor: 6, name: 'Fi' },
  ]);
});

test('the parser copes with messages split across chunks and ignores the unknown', () => {
  const messages = [];
  const feed = createParser((m) => messages.push(m));
  feed(Buffer.from([0xe0, 0x10]));
  feed(Buffer.from([0x00, 0xf0, 0x6c, 1, 2, 0xf7])); // unknown sysex
  assert.deepEqual(messages, [{ type: 'analog', channel: 0, value: 16 }]);
});

test('connect resolves with the firmware the board reports', async () => {
  const connect = fakeConnect();
  const client = new FirmataClient({ host: 'board.local', port: 3030, connect });
  const info = await client.connect();
  assert.deepEqual(info, { name: 'Fi', major: 2, minor: 5 });
  assert.deepEqual(connect.sockets[0].written[0], [0xf0, 0x79, 0xf7], 'queries the firmware');
  client.close();
});

test('connect rejects when the board never answers', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const client = new FirmataClient({
    host: 'x',
    connect: fakeConnect({ answer: false }),
    timeoutMs: 1000,
  });
  const result = client.connect();
  t.mock.timers.tick(1000);
  await assert.rejects(result, /No answer/);
});

test('the client encodes its commands', async () => {
  const connect = fakeConnect();
  const client = new FirmataClient({ host: 'x', connect });
  await client.connect();
  const socket = connect.sockets[0];
  socket.written.length = 0;
  client.setPinMode(13, PIN_MODE.OUTPUT);
  client.digitalWrite(13, true);
  client.analogWrite(9, 255);
  client.analogWrite(20, 1);
  client.reportAnalog(3);
  client.reportDigital(1);
  client.setSamplingInterval(250);
  assert.deepEqual(socket.written, [
    [0xf4, 13, 1],
    [0xf5, 13, 1],
    [0xe9, 0x7f, 0x01],
    [0xf0, 0x6f, 20, 1, 0, 0xf7],
    [0xc3, 1],
    [0xd1, 1],
    [0xf0, 0x7a, 0x7a, 1, 0xf7],
  ]);
  client.close();
});

test('the client emits close when the socket drops', async () => {
  const connect = fakeConnect();
  const client = new FirmataClient({ host: 'x', connect });
  await client.connect();
  let closed = 0;
  client.on('close', () => (closed += 1));
  connect.sockets[0].emit('close');
  await flush();
  assert.equal(closed, 1);
});
