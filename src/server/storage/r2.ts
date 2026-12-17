import "server-only";

import {
  GetObjectCommand,
  HeadObjectCommand,
  PutObjectCommand,
  S3Client,
} from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { AppError } from "@/lib/api/response";

export const PRESIGNED_URL_TTL_SECONDS = 300; // 5 minutes

function getR2Config() {
  const accountId = process.env.R2_ACCOUNT_ID?.trim();
  const accessKeyId = process.env.R2_ACCESS_KEY_ID?.trim();
  const secretAccessKey = process.env.R2_SECRET_ACCESS_KEY?.trim();
  const bucketName = process.env.R2_BUCKET_NAME?.trim();
  const endpoint =
    process.env.R2_ENDPOINT?.trim() ||
    (accountId ? `https://${accountId}.r2.cloudflarestorage.com` : undefined);

  return { accountId, accessKeyId, secretAccessKey, bucketName, endpoint };
}

export function isR2Configured(): boolean {
  const cfg = getR2Config();
  return Boolean(cfg.endpoint && cfg.accessKeyId && cfg.secretAccessKey && cfg.bucketName);
}

let cachedClient: S3Client | null = null;

function requireR2Client(): { client: S3Client; bucketName: string } {
  const cfg = getR2Config();
  if (!cfg.endpoint || !cfg.accessKeyId || !cfg.secretAccessKey || !cfg.bucketName) {
    throw new AppError(
      500,
      "INTERNAL_ERROR",
      "Cloudflare R2 storage is not configured. Set R2_ACCOUNT_ID, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY, and R2_BUCKET_NAME.",
    );
  }

  if (!cachedClient) {
    cachedClient = new S3Client({
      region: "auto",
      endpoint: cfg.endpoint,
      credentials: {
        accessKeyId: cfg.accessKeyId,
        secretAccessKey: cfg.secretAccessKey,
      },
    });
  }

  return { client: cachedClient, bucketName: cfg.bucketName };
}

export async function createR2PresignedUploadUrl(params: {
  key: string;
  mimeType: string;
  contentLength: number;
}): Promise<string> {
  const { client, bucketName } = requireR2Client();
  const command = new PutObjectCommand({
    Bucket: bucketName,
    Key: params.key,
    ContentType: params.mimeType,
    ContentLength: params.contentLength,
  });
  return getSignedUrl(client, command, { expiresIn: PRESIGNED_URL_TTL_SECONDS });
}

export async function createR2PresignedDownloadUrl(params: {
  key: string;
  filename: string;
}): Promise<string> {
  const { client, bucketName } = requireR2Client();
  const command = new GetObjectCommand({
    Bucket: bucketName,
    Key: params.key,
    ResponseContentDisposition: `inline; filename="${params.filename.replace(/"/g, "")}"`,
  });
  return getSignedUrl(client, command, { expiresIn: PRESIGNED_URL_TTL_SECONDS });
}

export async function verifyR2ObjectExists(key: string): Promise<{ contentLength: number }> {
  const { client, bucketName } = requireR2Client();
  try {
    const res = await client.send(new HeadObjectCommand({ Bucket: bucketName, Key: key }));
    return { contentLength: res.ContentLength ?? 0 };
  } catch {
    throw new AppError(404, "NOT_FOUND", "Uploaded object was not found in Cloudflare R2.");
  }
}
