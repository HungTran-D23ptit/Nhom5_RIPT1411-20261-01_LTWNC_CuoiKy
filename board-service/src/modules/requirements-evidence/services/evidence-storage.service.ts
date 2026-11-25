import {
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { createReadStream } from 'fs';
import { mkdir, rm, stat, writeFile } from 'fs/promises';
import { extname, join, resolve } from 'path';
import { randomUUID } from 'crypto';
import { Readable } from 'stream';

export interface StoredEvidenceFile {
  storageKey: string;
  originalName: string;
  mimeType: string;
  sizeBytes: number;
}

export interface EvidenceFileStream {
  stream: Readable;
  sizeBytes: number;
}

const MIME_EXTENSIONS: Readonly<Record<string, string>> = {
  'application/pdf': '.pdf',
  'image/jpeg': '.jpg',
  'image/png': '.png',
  'text/plain': '.txt',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document':
    '.docx',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet':
    '.xlsx',
};

@Injectable()
export class EvidenceStorageService {
  private readonly storageDirectory = resolve(
    process.env.EVIDENCE_STORAGE_DIR || join(process.cwd(), 'uploads', 'evidence'),
  );

  async save(file: Express.Multer.File): Promise<StoredEvidenceFile> {
    await mkdir(this.storageDirectory, { recursive: true });
    const extension = MIME_EXTENSIONS[file.mimetype] || extname(file.originalname);
    const storageKey = `${randomUUID()}${extension.toLowerCase()}`;
    await writeFile(this.resolveStoragePath(storageKey), file.buffer, {
      flag: 'wx',
    });

    return {
      storageKey,
      originalName: file.originalname,
      mimeType: file.mimetype,
      sizeBytes: file.size,
    };
  }

  async open(storageKey: string): Promise<EvidenceFileStream> {
    const filePath = this.resolveStoragePath(storageKey);
    try {
      const fileStat = await stat(filePath);
      return {
        stream: createReadStream(filePath),
        sizeBytes: fileStat.size,
      };
    } catch (error: unknown) {
      if (this.isMissingFile(error)) {
        throw new NotFoundException('Evidence file is no longer available');
      }
      throw error;
    }
  }

  async remove(storageKey: string): Promise<void> {
    await rm(this.resolveStoragePath(storageKey), { force: true });
  }

  private resolveStoragePath(storageKey: string): string {
    if (!/^[a-f0-9-]{36}(?:\.[a-z0-9]{1,8})?$/i.test(storageKey)) {
      throw new NotFoundException('Evidence file was not found');
    }
    return join(this.storageDirectory, storageKey);
  }

  private isMissingFile(error: unknown): boolean {
    return (
      typeof error === 'object' &&
      error !== null &&
      'code' in error &&
      error.code === 'ENOENT'
    );
  }
}
