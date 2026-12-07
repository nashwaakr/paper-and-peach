import { EventEmitter } from 'node:events';
import type { OrderStreamEvent } from '@/types/order';

const EVENT_NAME = 'order-event';

type GlobalWithOrderBus = typeof globalThis & {
  __paperAndPeachOrderBus?: EventEmitter;
};

function getOrderBus(): EventEmitter {
  const g = globalThis as GlobalWithOrderBus;
  if (!g.__paperAndPeachOrderBus) {
    const emitter = new EventEmitter();
    emitter.setMaxListeners(100);
    g.__paperAndPeachOrderBus = emitter;
  }
  return g.__paperAndPeachOrderBus;
}

export function emitOrderEvent(event: OrderStreamEvent): void {
  getOrderBus().emit(EVENT_NAME, event);
}

export function subscribeOrderEvents(listener: (event: OrderStreamEvent) => void): () => void {
  const bus = getOrderBus();
  bus.on(EVENT_NAME, listener);
  return () => {
    bus.off(EVENT_NAME, listener);
  };
}
