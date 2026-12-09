// -----------------------------------------------------------------------------
// Pin lists of the configuration, and the ids derived from them.
// -----------------------------------------------------------------------------

export const DEVICE_TYPE = 'firmata-board';

// Firmata has no serial number to identify a board with, and the address of a
// board on the network changes: one board per installation, one constant
// platform id. Changing it would orphan the device, its history and its scenes.
export const PLATFORM_DEVICE_ID = 'board';

const MAX_DIGITAL_PIN = 127;
const MAX_ANALOG_CHANNEL = 15;

/**
 * Parse a list such as "13, 7;8" into unique integers in 0..max, in order.
 * Anything that is not a valid pin number is dropped.
 */
export function parsePins(text, max = MAX_DIGITAL_PIN) {
  const pins = [];
  for (const part of String(text ?? '').split(/[\s,;]+/)) {
    if (/^\d+$/.test(part)) {
      const pin = Number(part);
      if (pin <= max && !pins.includes(pin)) {
        pins.push(pin);
      }
    }
  }
  return pins;
}

export const parseAnalogChannels = (text) => parsePins(text, MAX_ANALOG_CHANNEL);

// Feature keys: stable too, they are stored by Gladys and used in scenes.
export const featureKeys = {
  output: (pin) => `out${pin}`,
  pwm: (pin) => `pwm${pin}`,
  input: (pin) => `in${pin}`,
  analog: (channel) => `a${channel}`,
};
