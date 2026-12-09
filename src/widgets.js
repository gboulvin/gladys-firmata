// -----------------------------------------------------------------------------
// Dashboard widget `board_status` (manifest `widgets`): the connection of the
// board, live tiles of its inputs, and a reconnect button. Registered by
// index.js with `gladys.onWidgetGet` / `onWidgetAction`.
// -----------------------------------------------------------------------------

import { createLogger, WIDGET_COLORS } from '@gladysassistant/integration-sdk';
import { board } from './devices/board.js';
import { getLink } from './link.js';

const logger = createLogger({ name: 'widgets' });

export const BOARD_STATUS_WIDGET = 'board_status';
const ACTIONS = { RECONNECT: 'reconnect' };
// The widget budget is 6 tiles: keep room for the 5 first pins.
const MAX_TILES = 5;

export const WIDGETS = {
  [BOARD_STATUS_WIDGET]: {
    async get(gladys, { config }) {
      logger.debug(`onWidgetGet <- ${BOARD_STATUS_WIDGET}`);
      const status = getLink()?.status() ?? { connected: false };
      const device = board.buildDevice(gladys, config);
      // Live tiles: bound to the features, they follow the published states.
      const tiles = device.features.slice(0, MAX_TILES).map((feature) => ({
        type: 'value',
        label: feature.name,
        device_feature: feature.external_id,
      }));
      const rows = [
        {
          label: { en: 'Connection', fr: 'Connexion', de: 'Verbindung', es: 'Conexión' },
          icon: 'wifi',
          value: status.connected
            ? { en: 'Connected', fr: 'Connectée', de: 'Verbunden', es: 'Conectada' }
            : { en: 'Disconnected', fr: 'Déconnectée', de: 'Getrennt', es: 'Desconectada' },
          color: status.connected ? WIDGET_COLORS.SUCCESS : WIDGET_COLORS.DANGER,
        },
      ];
      if (status.firmware) {
        rows.push({
          label: { en: 'Firmware', fr: 'Firmware', de: 'Firmware', es: 'Firmware' },
          icon: 'cpu',
          value: `${status.firmware.name} ${status.firmware.major}.${status.firmware.minor}`,
          color: WIDGET_COLORS.NEUTRAL,
        });
      }
      return {
        // The connection changes without a config change: short TTL.
        ttl_seconds: 30,
        components: [
          ...tiles,
          { type: 'status', items: rows },
          {
            type: 'button',
            label: { en: 'Reconnect', fr: 'Reconnecter', de: 'Neu verbinden', es: 'Reconectar' },
            icon: 'refresh-cw',
            style: 'secondary',
            action: { key: ACTIONS.RECONNECT },
          },
        ],
      };
    },

    async action(gladys, { actionKey }) {
      logger.info(`onWidgetAction <- ${BOARD_STATUS_WIDGET}.${actionKey}`);
      if (actionKey === ACTIONS.RECONNECT) {
        const link = getLink();
        if (!link) {
          throw new Error('The board link is not started');
        }
        link.reconnect();
        return {
          en: 'Reconnecting to the board…',
          fr: 'Reconnexion à la carte…',
          de: 'Verbindung zum Board wird neu aufgebaut…',
          es: 'Reconectando con la placa…',
        };
      }
      throw new Error(`Unknown widget action: ${actionKey}`);
    },
  },
};

/** Ask the core to re-pull the widgets now (rate-limited core-side). */
export function refreshWidgets(gladys) {
  for (const key of Object.keys(WIDGETS)) {
    gladys.requestWidgetRefresh(key);
  }
}
