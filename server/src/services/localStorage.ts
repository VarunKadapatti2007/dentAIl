import fs from 'fs/promises';
import path from 'path';

const UPLOADS_ROOT = path.resolve(process.cwd(), 'uploads');

export function useLocalStorage(): boolean {
  return process.env.USE_LOCAL_STORAGE === 'true';
}

export function localUploadPath(relativePath: string): string {
  return path.join(UPLOADS_ROOT, relativePath);
}

export async function saveLocalUpload(
  relativePath: string,
  buffer: Buffer,
): Promise<void> {
  const fullPath = localUploadPath(relativePath);
  await fs.mkdir(path.dirname(fullPath), { recursive: true });
  await fs.writeFile(fullPath, buffer);
}

export async function readLocalUpload(relativePath: string): Promise<Buffer> {
  const normalized = relativePath.startsWith('local:')
    ? relativePath.slice('local:'.length)
    : relativePath;
  return fs.readFile(localUploadPath(normalized));
}

export function localUploadUrl(relativePath: string, port = process.env.PORT || 4000): string {
  return `http://localhost:${port}/uploads/${relativePath.split(path.sep).join('/')}`;
}

export function isLocalImagePath(imagePath: string | undefined): boolean {
  return Boolean(imagePath?.startsWith('local:'));
}
