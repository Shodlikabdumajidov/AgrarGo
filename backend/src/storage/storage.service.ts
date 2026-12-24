import { Inject, Injectable } from '@nestjs/common';
import { promises as fs } from 'fs';
import { dirname, isAbsolute, join, resolve } from 'path';
import { APP_ENV } from '../config/app-env.module';
import { AppEnv } from '../config/env.validation';
import { S3Store } from './s3-store';

const ctOf = (k: string) => (k.endsWith('.png') ? 'image/png' : k.endsWith('.webp') ? 'image/webp' : 'image/jpeg');

/**
 * Fayl saqlovi abstraksiyasi (STORAGE_DRIVER): chek rasmlari uchun doimiy, YOPIQ (ommaviy emas) nusxa.
 *  - local: diskdagi `STORAGE_LOCAL_DIR` (statik tarqatilmaydi). Render kabi vaqtinchalik diskda yo'qolishi mumkin: productionda s3.
 *  - s3: S3-mos API (Backblaze B2, Supabase Storage, AWS S3, R2) — rasmiy @aws-sdk/client-s3.
 * Doimiy manzil: `local://<key>` yoki `s3://<bucket>/<key>`; o'qish faqat administrator endpointi yoki imzolangan havola orqali.
 */
@Injectable()
export class StorageService {
  private s3: S3Store | null = null;
  constructor(@Inject(APP_ENV) private readonly env: AppEnv) {}

  private store(): S3Store {
    return (this.s3 ??= new S3Store({ endpoint: this.env.S3_ENDPOINT, bucket: this.env.S3_BUCKET, region: this.env.S3_REGION, accessKey: this.env.S3_ACCESS_KEY, secretKey: this.env.S3_SECRET_KEY }));
  }
  private localPath(key: string) {
    const base = isAbsolute(this.env.STORAGE_LOCAL_DIR) ? this.env.STORAGE_LOCAL_DIR : join(process.cwd(), this.env.STORAGE_LOCAL_DIR);
    const full = resolve(base, key);
    if (!full.startsWith(resolve(base))) throw new Error("Noto'g'ri saqlov kaliti");
    return full;
  }
  private keyOf(url: string): { driver: 'local' | 's3'; key: string } | null {
    if (url.startsWith('local://')) return { driver: 'local', key: url.slice(8) };
    const m = /^s3:\/\/[^/]+\/(.+)$/.exec(url);
    return m ? { driver: 's3', key: m[1] } : null;
  }

  async put(key: string, data: Buffer, contentType: string): Promise<string> {
    if (this.env.STORAGE_DRIVER === 's3') return this.store().put(key, data, contentType);
    const full = this.localPath(key);
    await fs.mkdir(dirname(full), { recursive: true });
    await fs.writeFile(full, data);
    return `local://${key}`;
  }

  async get(url: string): Promise<{ data: Buffer; contentType: string } | null> {
    const k = this.keyOf(url); if (!k) return null;
    if (k.driver === 'local') { try { return { data: await fs.readFile(this.localPath(k.key)), contentType: ctOf(k.key) }; } catch { return null; } }
    if (this.env.STORAGE_DRIVER !== 's3') return null;
    const r = await this.store().get(k.key);
    return r ? { data: r.data, contentType: r.contentType.startsWith('image/') ? r.contentType : ctOf(k.key) } : null;
  }

  /** Test va tozalash uchun o'chirish */
  async delete(url: string): Promise<void> {
    const k = this.keyOf(url); if (!k) return;
    if (k.driver === 'local') { await fs.rm(this.localPath(k.key), { force: true }); return; }
    if (this.env.STORAGE_DRIVER === 's3') await this.store().delete(k.key);
  }

  /** Vaqtinchalik imzolangan havola (faqat s3); local drayverda null — fayl admin endpointi orqali o'qiladi */
  async signedUrl(url: string, ttlSeconds = 900): Promise<string | null> {
    const k = this.keyOf(url);
    return k && k.driver === 's3' && this.env.STORAGE_DRIVER === 's3' ? this.store().signedUrl(k.key, ttlSeconds) : null;
  }
}
