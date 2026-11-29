import { Injectable } from '@nestjs/common';
import { EventEmitter } from 'events';
import { TrackingEvent } from './tracking.types';

/** Real vaqt hodisalari: yuk bo'yicha obuna (SSE oqimlari shu yerdan oziqlanadi). Bitta jarayon ichida ishlaydi. */
@Injectable()
export class TrackingHub {
  private readonly bus = new EventEmitter();
  constructor() { this.bus.setMaxListeners(0); }

  publish(e: TrackingEvent) { this.bus.emit(e.shipmentId, e); }

  /** Obunani bekor qiluvchi funksiya qaytaradi */
  subscribe(shipmentId: string, fn: (e: TrackingEvent) => void): () => void {
    this.bus.on(shipmentId, fn);
    return () => this.bus.off(shipmentId, fn);
  }

  listeners(shipmentId: string) { return this.bus.listenerCount(shipmentId); }
}
