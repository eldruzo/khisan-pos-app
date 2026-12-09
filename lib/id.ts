import { customAlphabet } from 'nanoid';

const nano = customAlphabet('0123456789abcdefghijklmnopqrstuvwxyz', 10);

export function newId(prefix: string): string {
  return `${prefix}_${nano()}`;
}
