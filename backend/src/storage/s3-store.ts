import { DeleteObjectCommand, GetObjectCommand, HeadObjectCommand, PutObjectCommand, S3Client } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';

export interface S3Config { endpoint: string; bucket: string; region: string; accessKey: string; secretKey: string }

/**
 * S3-mos saqlov (Backblaze B2, Supabase Storage, AWS S3, R2) — rasmiy @aws-sdk/client-s3 orqali.
 * Framework'ga bog'liq emas: StorageService ham, scripts/test-s3.ts ham shuni ishlatadi.
 */
export class S3Store {
  private readonly client: S3Client;
  constructor(private readonly cfg: S3Config) {
    this.client = new S3Client({
      endpoint: cfg.endpoint, region: cfg.region, forcePathStyle: true,
      credentials: { accessKeyId: cfg.accessKey, secretAccessKey: cfg.secretKey },
      // Backblaze B2 / ba'zi S3-mos xizmatlar yangi SDK'ning majburiy CRC32 sarlavhalarini qabul qilmaydi
      requestChecksumCalculation: 'WHEN_REQUIRED', responseChecksumValidation: 'WHEN_REQUIRED',
      maxAttempts: 3,
    });
  }

  async put(key: string, data: Buffer, contentType: string): Promise<string> {
    await this.client.send(new PutObjectCommand({ Bucket: this.cfg.bucket, Key: key, Body: data, ContentType: contentType, ContentLength: data.length }));
    return `s3://${this.cfg.bucket}/${key}`;
  }

  async get(key: string): Promise<{ data: Buffer; contentType: string } | null> {
    try {
      const r = await this.client.send(new GetObjectCommand({ Bucket: this.cfg.bucket, Key: key }));
      return { data: Buffer.from(await r.Body!.transformToByteArray()), contentType: r.ContentType ?? 'application/octet-stream' };
    } catch (e: any) {
      if (e?.name === 'NoSuchKey' || e?.$metadata?.httpStatusCode === 404) return null;
      throw e;
    }
  }

  async exists(key: string): Promise<boolean> {
    try { await this.client.send(new HeadObjectCommand({ Bucket: this.cfg.bucket, Key: key })); return true; }
    catch (e: any) { if (e?.$metadata?.httpStatusCode === 404 || e?.name === 'NotFound') return false; throw e; }
  }

  async delete(key: string): Promise<void> { await this.client.send(new DeleteObjectCommand({ Bucket: this.cfg.bucket, Key: key })); }

  /** Vaqtinchalik imzolangan havola (sukut 15 daqiqa); bucket ommaviy bo'lishi shart emas */
  async signedUrl(key: string, ttlSeconds = 900): Promise<string> {
    return getSignedUrl(this.client, new GetObjectCommand({ Bucket: this.cfg.bucket, Key: key }), { expiresIn: ttlSeconds });
  }

  destroy() { this.client.destroy(); }
}
