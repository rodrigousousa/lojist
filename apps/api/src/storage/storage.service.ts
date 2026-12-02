import { BadRequestException, Inject, Injectable } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { mkdir, readFile, unlink, writeFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { APP_CONFIG, AppConfig } from '../config';

const SIGNATURES: { mime: string; ext: string; test: (b: Buffer) => boolean }[] = [
  { mime: 'image/jpeg', ext: 'jpg', test: (b) => b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff },
  { mime: 'image/png', ext: 'png', test: (b) => b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) },
  { mime: 'image/webp', ext: 'webp', test: (b) => b.subarray(0, 4).toString() === 'RIFF' && b.subarray(8, 12).toString() === 'WEBP' },
];

/** Detecta o tipo real do arquivo pelos bytes iniciais (não confia na extensão). */
export function detectImage(buffer: Buffer) {
  return SIGNATURES.find((s) => s.test(buffer)) ?? null;
}

/**
 * Armazenamento de arquivos. Driver local para desenvolvimento; em produção
 * o mesmo contrato será implementado com S3/Supabase Storage.
 * As chaves são sempre prefixadas pela empresa: {companyId}/...
 */
@Injectable()
export class StorageService {
  private readonly root: string;
  constructor(@Inject(APP_CONFIG) config: AppConfig) {
    this.root = resolve(config.storageLocalDir);
  }

  private pathFor(key: string) {
    const full = resolve(join(this.root, key));
    if (!full.startsWith(this.root + '/')) throw new BadRequestException('Caminho de arquivo inválido.');
    return full;
  }

  async saveImage(companyId: string, folder: string, buffer: Buffer) {
    const type = detectImage(buffer);
    if (!type) throw new BadRequestException('Formato de imagem não suportado. Envie JPG, PNG ou WEBP.');
    const key = `${companyId}/${folder}/${randomUUID()}.${type.ext}`;
    const path = this.pathFor(key);
    await mkdir(dirname(path), { recursive: true });
    await writeFile(path, buffer);
    return { key, mimeType: type.mime, sizeBytes: buffer.length };
  }

  read(key: string) {
    return readFile(this.pathFor(key));
  }

  async remove(key: string) {
    await unlink(this.pathFor(key)).catch(() => undefined);
  }
}
