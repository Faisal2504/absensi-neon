import {
  DeleteObjectCommand,
  GetObjectCommand,
  HeadBucketCommand,
  PutObjectCommand,
  S3Client,
} from '@aws-sdk/client-s3';

const MAX_OBJECT_BYTES = 10 * 1024 * 1024;
const REQUIRED_PREFIX = 'attendance/';

let client: S3Client | null = null;

function requiredEnv(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`Konfigurasi Tigris belum lengkap: ${name}`);
  return value;
}

function getConfig() {
  return {
    endpoint: requiredEnv('TIGRIS_STORAGE_ENDPOINT'),
    region: process.env.TIGRIS_STORAGE_REGION || 'auto',
    bucket: requiredEnv('TIGRIS_STORAGE_BUCKET'),
    accessKeyId: requiredEnv('TIGRIS_STORAGE_ACCESS_KEY_ID'),
    secretAccessKey: requiredEnv('TIGRIS_STORAGE_SECRET_ACCESS_KEY'),
  };
}

/** Server-side S3 client. Never import this module from client components. */
export function getTigrisClient(): S3Client {
  if (client) return client;

  const config = getConfig();
  client = new S3Client({
    endpoint: config.endpoint,
    region: config.region,
    forcePathStyle: true,
    credentials: {
      accessKeyId: config.accessKeyId,
      secretAccessKey: config.secretAccessKey,
    },
  });

  return client;
}

function getBucket(): string {
  return getConfig().bucket;
}

function validateObjectKey(key: string): void {
  if (
    !key.startsWith(REQUIRED_PREFIX) ||
    key.startsWith('/') ||
    key.includes('..') ||
    key.includes('\\') ||
    key.length > 512
  ) {
    throw new Error('Object key tidak valid. Gunakan prefix attendance/.');
  }
}

export async function checkTigrisConnection(): Promise<void> {
  await getTigrisClient().send(
    new HeadBucketCommand({ Bucket: getBucket() }),
  );
}

export async function putTigrisObject(input: {
  key: string;
  body: Uint8Array;
  contentType: string;
}): Promise<void> {
  validateObjectKey(input.key);

  if (!(input.body instanceof Uint8Array) || input.body.byteLength === 0) {
    throw new Error('File kosong atau format data tidak valid.');
  }
  if (input.body.byteLength > MAX_OBJECT_BYTES) {
    throw new Error('Ukuran file melebihi batas staging 10 MB.');
  }
  if (!input.contentType || input.contentType.length > 128) {
    throw new Error('Content-Type tidak valid.');
  }

  await getTigrisClient().send(
    new PutObjectCommand({
      Bucket: getBucket(),
      Key: input.key,
      Body: input.body,
      ContentLength: input.body.byteLength,
      ContentType: input.contentType,
    }),
  );
}

export async function getTigrisObject(key: string) {
  validateObjectKey(key);
  return getTigrisClient().send(
    new GetObjectCommand({ Bucket: getBucket(), Key: key }),
  );
}

export async function deleteTigrisObject(key: string): Promise<void> {
  validateObjectKey(key);
  await getTigrisClient().send(
    new DeleteObjectCommand({ Bucket: getBucket(), Key: key }),
  );
}
