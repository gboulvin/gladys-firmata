// -----------------------------------------------------------------------------
// Scene actions (manifest `scene_actions`), keyed by the same `key`; index.js
// registers each with `gladys.onSceneAction`. `fields` arrive resolved by the
// core; the resolved object holds the declared `outputs`. Throwing fails this
// action only. Scene TRIGGERS are fired by the link (src/link.js).
// -----------------------------------------------------------------------------

import { createLogger } from '@gladysassistant/integration-sdk';
import { getLink } from './link.js';

const logger = createLogger({ name: 'scenes' });

function requireLink() {
  const link = getLink();
  if (!link) {
    throw new Error('The board link is not started');
  }
  return link;
}

export const SCENE_ACTIONS = {
  async set_output(gladys, { fields }) {
    const pin = Number(fields.pin);
    logger.info(`Scene action set_output <- D${pin} ${fields.state}`);
    requireLink().setOutput(pin, fields.state === 'on');
    return { done: true };
  },

  async set_pwm(gladys, { fields }) {
    const pin = Number(fields.pin);
    logger.info(`Scene action set_pwm <- D${pin} ${fields.level}`);
    requireLink().setPwm(pin, fields.level);
    return { done: true };
  },

  async reconnect_board() {
    logger.info('Scene action reconnect_board');
    requireLink().reconnect();
    return { done: true };
  },
};
