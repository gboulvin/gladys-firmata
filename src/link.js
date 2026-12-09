// -----------------------------------------------------------------------------
// The live link to the board: connection (with retries), pin setup, incoming
// pin changes published as states and scene events, and the commands.
//
// A Firmata board only serves ONE TCP client at a time, so the integration
// keeps a single permanent connection and everything else (commands, the
// "test" action, the widget) goes through it.
// -----------------------------------------------------------------------------

import { createLogger } from '@gladysassistant/integration-sdk';
import { FirmataClient, PIN_MODE } from './firmata.js';
import { DEVICE_TYPE, PLATFORM_DEVICE_ID, featureKeys } from './pins.js';

const logger = createLogger({ name: 'link' });

export const INPUT_CHANGED_TRIGGER = 'input_changed';
export const CONNECTION_CHANGED_TRIGGER = 'board_connection_changed';

const RETRY_MIN_MS = 5_000;
const RETRY_MAX_MS = 60_000;
// A board samples its analog inputs every 19 ms by default: far too chatty.
const SAMPLING_INTERVAL_MS = 250;
// An analog reading is published when it moved by this much (of 1023)...
const ANALOG_DEADBAND = 2;
// ...at most once a second, and at least once a minute while it changes.
const ANALOG_MIN_INTERVAL_MS = 1_000;
const ANALOG_MAX_INTERVAL_MS = 60_000;

const NOT_CONNECTED = {
  en: 'The board is not connected.',
  fr: "La carte n'est pas connectée.",
  de: 'Das Board ist nicht verbunden.',
  es: 'La placa no está conectada.',
};

let current = null;

/** The running link, or `null` when the integration has not started one. */
export function getLink() {
  return current;
}

/**
 * Create the link of one board. `connect` (a net.connect look-alike) is
 * injectable for the tests.
 */
export function createLink(gladys, config, { connect, now = Date.now } = {}) {
  const ids = gladys.externalIds(DEVICE_TYPE, PLATFORM_DEVICE_ID);
  const outputLevels = new Map();
  const pwmLevels = new Map();
  const inputLevels = new Map();
  const analogLast = new Map();
  let client = null;
  let connected = false;
  let reported = null;
  let firmware = null;
  let timer = null;
  let retryDelay = RETRY_MIN_MS;
  let stopped = true;

  const fail = (label) => (err) => logger.error(label, err);

  function publish(featureKey, value) {
    gladys.publishState(ids.feature(featureKey), value).catch(fail('publishState failed'));
  }

  function fire(key, data) {
    gladys
      .publishSceneEvent(key, { device: ids.device, ...data })
      .catch(fail('scene event failed'));
  }

  function setup() {
    client.setSamplingInterval(SAMPLING_INTERVAL_MS);
    for (const pin of config.outputs) {
      client.setPinMode(pin, PIN_MODE.OUTPUT);
      const level = outputLevels.get(pin) ?? 0;
      client.digitalWrite(pin, level);
      publish(featureKeys.output(pin), level);
    }
    for (const pin of config.pwm) {
      client.setPinMode(pin, PIN_MODE.PWM);
      const percent = pwmLevels.get(pin) ?? 0;
      client.analogWrite(pin, Math.round((percent * 255) / 100));
      publish(featureKeys.pwm(pin), percent);
    }
    const ports = new Set();
    for (const pin of config.inputs) {
      client.setPinMode(pin, config.input_pullup ? PIN_MODE.PULLUP : PIN_MODE.INPUT);
      ports.add(pin >> 3);
    }
    for (const port of ports) {
      client.reportDigital(port, true);
    }
    for (const channel of config.analog) {
      client.reportAnalog(channel, true);
    }
  }

  function onDigital({ port, mask }) {
    for (const pin of config.inputs) {
      if (pin >> 3 !== port) {
        continue;
      }
      const level = (mask >> (pin & 7)) & 1;
      const previous = inputLevels.get(pin);
      if (previous === level) {
        continue;
      }
      inputLevels.set(pin, level);
      publish(featureKeys.input(pin), level);
      // The first report after a (re)connection is a state, not a change.
      if (previous !== undefined) {
        fire(INPUT_CHANGED_TRIGGER, { pin, state: level ? 'high' : 'low' });
      }
    }
  }

  function onAnalog({ channel, value }) {
    if (!config.analog.includes(channel)) {
      return;
    }
    const last = analogLast.get(channel);
    const at = now();
    if (last) {
      const age = at - last.at;
      const moved = Math.abs(value - last.value) >= ANALOG_DEADBAND;
      const due = value !== last.value && age >= ANALOG_MAX_INTERVAL_MS;
      if (!((moved && age >= ANALOG_MIN_INTERVAL_MS) || due)) {
        return;
      }
    }
    analogLast.set(channel, { value, at });
    publish(featureKeys.analog(channel), value);
  }

  function setConnected(value) {
    const changed = connected !== value;
    connected = value;
    // Reported once per outcome, so a board that never answers is shown too.
    if (reported === value) {
      return;
    }
    reported = value;
    if (value) {
      gladys.setConnectionStatus(true).catch(fail('setConnectionStatus failed'));
    } else {
      gladys
        .setConnectionStatus(false, {
          en: 'The board is unreachable, retrying.',
          fr: 'La carte est injoignable, nouvelle tentative en cours.',
          de: 'Das Board ist nicht erreichbar, neuer Versuch läuft.',
          es: 'La placa no responde, se reintentará.',
        })
        .catch(fail('setConnectionStatus failed'));
    }
    if (changed) {
      gladys.requestWidgetRefresh('board_status');
      fire(CONNECTION_CHANGED_TRIGGER, { state: value ? 'connected' : 'disconnected' });
    }
  }

  function scheduleRetry() {
    if (stopped || timer) {
      return;
    }
    timer = setTimeout(() => {
      timer = null;
      open();
    }, retryDelay);
    retryDelay = Math.min(retryDelay * 2, RETRY_MAX_MS);
  }

  function open() {
    if (stopped) {
      return;
    }
    if (!config.host) {
      gladys
        .setConnectionStatus(false, {
          en: 'Set the address of the board in the configuration.',
          fr: "Renseignez l'adresse de la carte dans la configuration.",
          de: 'Geben Sie die Adresse des Boards in der Konfiguration an.',
          es: 'Indique la dirección de la placa en la configuración.',
        })
        .catch(fail('setConnectionStatus failed'));
      return;
    }
    const board = new FirmataClient({ host: config.host, port: config.port, connect });
    client = board;
    board.on('digital', onDigital);
    board.on('analog', onAnalog);
    board.on('error', (err) => logger.warn(`Board error: ${err.message}`));
    board.on('close', () => {
      if (client === board) {
        client = null;
        setConnected(false);
        scheduleRetry();
      }
    });
    board.connect().then(
      (info) => {
        if (client !== board) {
          return;
        }
        firmware = info;
        retryDelay = RETRY_MIN_MS;
        inputLevels.clear();
        analogLast.clear();
        logger.info(`Board ready: ${info.name} ${info.major}.${info.minor}`);
        setup();
        setConnected(true);
      },
      (err) => {
        if (client === board) {
          logger.warn(`Connection failed: ${err.message}`);
          board.close();
          client = null;
          setConnected(false);
          scheduleRetry();
        }
      },
    );
  }

  function requireBoard(pins, pin, what) {
    if (!pins.includes(pin)) {
      throw new Error(`Pin ${pin} is not configured as ${what}`);
    }
    if (!connected || !client) {
      throw new Error(NOT_CONNECTED.en);
    }
  }

  return {
    start() {
      stopped = false;
      open();
    },
    stop() {
      stopped = true;
      clearTimeout(timer);
      timer = null;
      const board = client;
      client = null;
      connected = false;
      board?.close();
    },
    /** Drop the current connection and try again right now. */
    reconnect() {
      clearTimeout(timer);
      timer = null;
      retryDelay = RETRY_MIN_MS;
      const board = client;
      client = null;
      if (board) {
        board.close();
      }
      setConnected(false);
      open();
    },
    status() {
      return { connected, firmware, host: config.host, port: config.port };
    },
    setOutput(pin, on) {
      requireBoard(config.outputs, pin, 'a digital output');
      const level = on ? 1 : 0;
      client.digitalWrite(pin, level);
      outputLevels.set(pin, level);
      publish(featureKeys.output(pin), level);
    },
    /** `percent` 0-100, scaled to the 0-255 duty of an Arduino PWM pin. */
    setPwm(pin, percent) {
      requireBoard(config.pwm, pin, 'a PWM output');
      const level = Math.min(100, Math.max(0, Math.round(Number(percent))));
      client.analogWrite(pin, Math.round((level * 255) / 100));
      pwmLevels.set(pin, level);
      publish(featureKeys.pwm(pin), level);
    },
  };
}

/** Start the link of the current config, replacing the previous one. */
export function startLink(gladys, config, options) {
  stopLink();
  current = createLink(gladys, config, options);
  current.start();
  return stopLink;
}

export function stopLink() {
  current?.stop();
  current = null;
}

/**
 * Handler of the `test_connection` action. A board serves one client at a
 * time: when the permanent link is up, report on it instead of opening a
 * second connection that the board would refuse.
 */
export async function testConnection(config, { connect } = {}) {
  const link = current?.status();
  let info = link?.connected ? link.firmware : null;
  if (!info) {
    if (!config.host) {
      return {
        en: 'Set the address of the board first.',
        fr: "Renseignez d'abord l'adresse de la carte.",
        de: 'Geben Sie zuerst die Adresse des Boards an.',
        es: 'Indique primero la dirección de la placa.',
      };
    }
    const probe = new FirmataClient({ host: config.host, port: config.port, connect });
    probe.on('error', () => {});
    try {
      info = await probe.connect();
    } catch (err) {
      return {
        en: `Cannot reach the board: ${err.message}`,
        fr: `Carte injoignable : ${err.message}`,
        de: `Board nicht erreichbar: ${err.message}`,
        es: `No se puede alcanzar la placa: ${err.message}`,
      };
    } finally {
      probe.close();
    }
  }
  const text = `${info.name} ${info.major}.${info.minor}`;
  return {
    en: `Board found: ${text}.`,
    fr: `Carte trouvée : ${text}.`,
    de: `Board gefunden: ${text}.`,
    es: `Placa encontrada: ${text}.`,
  };
}
