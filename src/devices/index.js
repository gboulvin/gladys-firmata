// -----------------------------------------------------------------------------
// Device registry: one blueprint per device type, in its own file.
//   - key, deviceExternalId(gladys), buildDevice(gladys, config): discovery
//     (every feature carries name, min, max, read_only and has_feedback);
//   - onSetValue(gladys, {...})   (optional): run a user command;
//   - startPush(gladys, config)   (optional): start the real-time link, returns
//     its cleanup;
//   - sceneTriggers               (optional): keys of the manifest
//     `scene_triggers` the device fires with `gladys.publishSceneEvent`.
// -----------------------------------------------------------------------------

import { board } from './board.js';

export const DEVICE_BLUEPRINTS = [board];

// Every scene trigger key the devices fire: each one must be declared in the
// manifest `scene_triggers` field, or the core answers 404 (see the tests).
export const SCENE_TRIGGER_KEYS = DEVICE_BLUEPRINTS.flatMap((bp) => bp.sceneTriggers ?? []);

/**
 * The discovery payload. A board with no pin configured has nothing to expose,
 * and Gladys refuses a device without feature.
 */
export function buildDiscoveredDevices(gladys, config) {
  return DEVICE_BLUEPRINTS.map((bp) => bp.buildDevice(gladys, config)).filter(
    (device) => device.features.length > 0,
  );
}

/** Find the blueprint that owns a device, from its external_id. */
export function findBlueprintByDevice(gladys, device) {
  return DEVICE_BLUEPRINTS.find((bp) => bp.deviceExternalId(gladys) === device.external_id);
}
