import mqtt, { type MqttClient } from 'mqtt';

const BROKER_URL = 'wss://broker.emqx.io:8084/mqtt';

export interface RelayChannel {
  publish: (payload: Record<string, unknown>, qos?: 0 | 1) => void;
  close: () => void;
}

/**
 * Firewall-proof real-time Pub/Sub channel over TLS WebSockets (MQTT-WSS).
 * Works across any Wi-Fi, 4G/5G, corporate firewall, or Windows Defender setup
 * without WebRTC ICE/NAT failures.
 */
export function openRelayChannel(opts: {
  roomId: string;
  role: 'host' | 'client';
  onConnect: () => void;
  onMessage: (data: Record<string, unknown>) => void;
  onError?: (err: string) => void;
}): RelayChannel {
  const { roomId, role, onConnect, onMessage, onError } = opts;
  const subTopic = `eduboard/v1/${roomId}/${role === 'host' ? 'to-host' : 'to-client'}`;
  const pubTopic = `eduboard/v1/${roomId}/${role === 'host' ? 'to-client' : 'to-host'}`;

  const client: MqttClient = mqtt.connect(BROKER_URL, {
    clientId: `eb_${role}_${Math.random().toString(36).slice(2, 10)}`,
    clean: true,
    connectTimeout: 8000,
    reconnectPeriod: 2000,
  });

  client.on('connect', () => {
    client.subscribe(subTopic, { qos: 0 }, (err) => {
      if (err) {
        onError?.(err.message);
      } else {
        onConnect();
      }
    });
  });

  client.on('message', (_topic, payload) => {
    try {
      const parsed = JSON.parse(payload.toString()) as Record<string, unknown>;
      onMessage(parsed);
    } catch {
      // ignore malformed messages
    }
  });

  client.on('error', (err) => {
    onError?.(err.message || 'Relay connection error');
  });

  return {
    publish(payload, qos = 0) {
      if (client.connected) {
        client.publish(pubTopic, JSON.stringify(payload), { qos });
      }
    },
    close() {
      try {
        client.end(true);
      } catch {
        // ignore
      }
    },
  };
}
