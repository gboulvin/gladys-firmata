// -----------------------------------------------------------------------------
// Integration configuration, filled in by the user from the `config_schema` of
// the manifest. `normalizeConfig` merges the defaults and parses the pin lists,
// so the rest of the code never deals with `undefined` or raw text.
// -----------------------------------------------------------------------------

import { DEFAULT_PORT } from './firmata.js';
import { parseAnalogChannels, parsePins } from './pins.js';

// MUST stay consistent with the `default` values of the manifest `config_schema`.
export const DEFAULT_CONFIG = {
  port: DEFAULT_PORT,
  input_pullup: false,
};

/**
 * @param {Record<string, unknown>} raw config returned by the SDK
 * @returns the config with `host`, `port`, `input_pullup` and the parsed pin
 * lists `outputs`, `pwm`, `inputs` (digital pins) and `analog` (channels).
 * A pin listed twice keeps its first role (output, then PWM, then input).
 */
export function normalizeConfig(raw = {}) {
  const outputs = parsePins(raw.digital_outputs);
  const pwm = parsePins(raw.pwm_outputs).filter((pin) => !outputs.includes(pin));
  const inputs = parsePins(raw.digital_inputs).filter(
    (pin) => !outputs.includes(pin) && !pwm.includes(pin),
  );
  const port = Number(raw.port ?? DEFAULT_CONFIG.port);
  return {
    host: String(raw.host ?? '').trim(),
    port: Number.isInteger(port) && port > 0 && port < 65536 ? port : DEFAULT_CONFIG.port,
    input_pullup: raw.input_pullup === true,
    outputs,
    pwm,
    inputs,
    analog: parseAnalogChannels(raw.analog_inputs),
  };
}
