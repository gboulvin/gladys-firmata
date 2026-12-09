// -----------------------------------------------------------------------------
// The Firmata board: one Gladys device whose features are the pins the user
// listed in the configuration.
//
//   digital output  -> switch / binary, read-write
//   PWM output      -> light / brightness 0-100 %, read-write
//   digital input   -> input / binary, read-only
//   analog input    -> sensor / integer 0-1023 (raw 10-bit reading), read-only
// -----------------------------------------------------------------------------

import {
  DEVICE_FEATURE_CATEGORIES,
  DEVICE_FEATURE_TYPES,
  DEVICE_FEATURE_UNITS,
} from '@gladysassistant/integration-sdk';
import { DEVICE_TYPE, PLATFORM_DEVICE_ID, featureKeys } from '../pins.js';
import { getLink, INPUT_CHANGED_TRIGGER, CONNECTION_CHANGED_TRIGGER, startLink } from '../link.js';

export const board = {
  key: DEVICE_TYPE,

  // Scene triggers the link fires with `gladys.publishSceneEvent`.
  sceneTriggers: [INPUT_CHANGED_TRIGGER, CONNECTION_CHANGED_TRIGGER],

  deviceExternalId(gladys) {
    return gladys.externalIds(DEVICE_TYPE, PLATFORM_DEVICE_ID).device;
  },

  buildDevice(gladys, config) {
    const ids = gladys.externalIds(DEVICE_TYPE, PLATFORM_DEVICE_ID);
    const features = [];
    for (const pin of config.outputs) {
      features.push({
        name: `Output D${pin}`,
        external_id: ids.feature(featureKeys.output(pin)),
        category: DEVICE_FEATURE_CATEGORIES.SWITCH,
        type: DEVICE_FEATURE_TYPES.SWITCH.BINARY,
        min: 0,
        max: 1,
        read_only: false,
        has_feedback: false,
        keep_history: true,
      });
    }
    for (const pin of config.pwm) {
      features.push({
        name: `PWM D${pin}`,
        external_id: ids.feature(featureKeys.pwm(pin)),
        category: DEVICE_FEATURE_CATEGORIES.LIGHT,
        type: DEVICE_FEATURE_TYPES.LIGHT.BRIGHTNESS,
        unit: DEVICE_FEATURE_UNITS.PERCENT,
        min: 0,
        max: 100,
        read_only: false,
        has_feedback: false,
        keep_history: true,
      });
    }
    for (const pin of config.inputs) {
      features.push({
        name: `Input D${pin}`,
        external_id: ids.feature(featureKeys.input(pin)),
        category: DEVICE_FEATURE_CATEGORIES.INPUT,
        type: DEVICE_FEATURE_TYPES.INPUT.BINARY,
        min: 0,
        max: 1,
        read_only: true,
        has_feedback: false,
        keep_history: true,
      });
    }
    for (const channel of config.analog) {
      features.push({
        name: `Analog A${channel}`,
        external_id: ids.feature(featureKeys.analog(channel)),
        category: DEVICE_FEATURE_CATEGORIES.UNKNOWN,
        type: DEVICE_FEATURE_TYPES.SENSOR.INTEGER,
        min: 0,
        max: 1023,
        read_only: true,
        has_feedback: false,
        keep_history: true,
      });
    }
    return { name: 'Firmata board', external_id: ids.device, features };
  },

  async onSetValue(gladys, { feature, value, config }) {
    const link = getLink();
    if (!link) {
      throw new Error('The board link is not started');
    }
    const ids = gladys.externalIds(DEVICE_TYPE, PLATFORM_DEVICE_ID);
    for (const pin of config.outputs) {
      if (feature.external_id === ids.feature(featureKeys.output(pin))) {
        return link.setOutput(pin, Number(value) !== 0);
      }
    }
    for (const pin of config.pwm) {
      if (feature.external_id === ids.feature(featureKeys.pwm(pin))) {
        return link.setPwm(pin, value);
      }
    }
    throw new Error(`Feature ${feature.external_id} is read-only`);
  },

  startPush(gladys, config) {
    return startLink(gladys, config);
  },
};
