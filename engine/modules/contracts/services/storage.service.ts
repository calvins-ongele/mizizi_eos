import crypto from 'crypto';
import fs from 'fs/promises';
import path from 'path';
import { S3Client, PutObjectCommand, GetObjectCommand } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';

export interface StoredObjectResult {
  driver: 'local' | 's3';
  storagePath: string;
  sha256Hash: string;
  sizeBytes: number;
}

export class ContractStorageService {
  private readonly useS3: boolean;
  private readonly localBaseDir: string;
  private readonly s3Client?: S3Client;
  private readonly s3Bucket?: string;

  constructor() {
    this.useS3 = process.env.S3_STORAGE === 'Y';
    this.localBaseDir =
      process.env.CONTRACT_LOCAL_STORAGE_DIR ||
      path.resolve(process.cwd(), 'storage/contracts');

    if (this.useS3) {
      this.s3Bucket = process.env.S3_BUCKET_NAME!;
      this.s3Client = new S3Client({
        region: process.env.S3_REGION || 'us-east-1',
        endpoint: process.env.S3_ENDPOINT || undefined,
        forcePathStyle: process.env.S3_FORCE_PATH_STYLE === 'true',
        credentials: {
          accessKeyId: process.env.S3_ACCESS_KEY_ID!,
          secretAccessKey: process.env.S3_SECRET_ACCESS_KEY!,
        },
      });
    }
  }

  public computeSha256(buffer: Buffer): string {
    return crypto.createHash('sha256').update(buffer).digest('hex');
  }

  /**
   * Stores an immutable file under an organization-isolated key structure:
   * org_{orgUuid}/contract_{contractUuid}/{stage}/{fileName}
   */
  public async putImmutableFile(params: {
    organizationUuid: string;
    contractUuid: string;
    stage: 'source' | 'working' | 'signing' | 'executed';
    fileName: string;
    buffer: Buffer;
    mimeType: string;
  }): Promise<StoredObjectResult> {
    const sha256Hash = this.computeSha256(params.buffer);
    const safeName = params.fileName.replace(/[^a-zA-Z0-9._-]/g, '_');
    const relativeKey = `org_${params.organizationUuid}/contract_${params.contractUuid}/${params.stage}/${Date.now()}_${safeName}`;

    if (this.useS3 && this.s3Client && this.s3Bucket) {
      await this.s3Client.send(
        new PutObjectCommand({
          Bucket: this.s3Bucket,
          Key: relativeKey,
          Body: params.buffer,
          ContentType: params.mimeType,
          Metadata: {
            sha256: sha256Hash,
            organization_uuid: params.organizationUuid,
          },
        })
      );

      return {
        driver: 's3',
        storagePath: relativeKey,
        sha256Hash,
        sizeBytes: params.buffer.byteLength,
      };
    }

    // Private Local Filesystem
    const fullPath = path.join(this.localBaseDir, relativeKey);
    await fs.mkdir(path.dirname(fullPath), { recursive: true });
    await fs.writeFile(fullPath, params.buffer, { flag: 'wx' }); // 'wx' fails if file exists (immutability)

    return {
      driver: 'local',
      storagePath: relativeKey,
      sha256Hash,
      sizeBytes: params.buffer.byteLength,
    };
  }

  public async getFileBuffer(driver: 'local' | 's3', storagePath: string): Promise<Buffer> {
    if (driver === 's3') {
      if (!this.s3Client || !this.s3Bucket) {
        throw new Error('S3 client is not configured.');
      }
      const response = await this.s3Client.send(
        new GetObjectCommand({ Bucket: this.s3Bucket, Key: storagePath })
      );
      const byteArray = await response.Body!.transformToByteArray();
      return Buffer.from(byteArray);
    }

    const fullPath = path.join(this.localBaseDir, storagePath);
    return fs.readFile(fullPath);
  }

  public async getPresignedDownloadUrl(storagePath: string, expiresInSeconds = 900): Promise<string> {
    if (!this.useS3 || !this.s3Client || !this.s3Bucket) {
      throw new Error('Presigned URLs only apply to S3 storage; stream local files via authenticated API.');
    }
    return getSignedUrl(
      this.s3Client,
      new GetObjectCommand({ Bucket: this.s3Bucket, Key: storagePath }),
      { expiresIn: expiresInSeconds }
    );
  }
}