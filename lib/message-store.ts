import { promises as fs } from 'fs';
import os from 'os';
import path from 'path';
import { get, put } from '@vercel/blob';

export interface CustomerMessageRecord {
  id: string;
  name: string;
  email?: string;
  phone?: string;
  orderNo?: string;
  message: string;
  date: string;
  status?: 'new' | 'handled';
}

const MESSAGES_BLOB_PATH = 'customer/messages.json';
const BLOB_TIMEOUT_MS = 10000;

function getLocalDataDirectory() {
  if (isProduction() && !hasBlobConfig()) {
    return path.join(process.env.TMPDIR || os.tmpdir(), 'rishabh-shop', 'data');
  }

  return path.join(process.cwd(), 'data');
}

const localMessagesPath = path.join(getLocalDataDirectory(), 'messages.json');

function hasBlobConfig() {
  return Boolean(process.env.BLOB_READ_WRITE_TOKEN || process.env.BLOB_STORE_ID);
}

function isProduction() {
  return process.env.VERCEL === '1' || process.env.NODE_ENV === 'production';
}

async function withBlobTimeout<T>(operation: Promise<T>) {
  let timeoutId: NodeJS.Timeout | undefined;
  const timeout = new Promise<never>((_, reject) => {
    timeoutId = setTimeout(() => reject(new Error('Vercel Blob request timed out.')), BLOB_TIMEOUT_MS);
  });

  try {
    return await Promise.race([operation, timeout]);
  } finally {
    if (timeoutId) clearTimeout(timeoutId);
  }
}

function normalizeMessages(value: unknown): CustomerMessageRecord[] {
  if (!Array.isArray(value)) return [];

  return value.filter((item): item is CustomerMessageRecord => {
    if (!item || typeof item !== 'object') return false;
    const message = item as CustomerMessageRecord;
    return Boolean(message.id && message.name && message.message && message.date);
  });
}

async function streamToText(stream: ReadableStream<Uint8Array>) {
  return new Response(stream).text();
}

async function readLocalMessages() {
  try {
    const fileContent = await fs.readFile(localMessagesPath, 'utf-8');
    return normalizeMessages(JSON.parse(fileContent));
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error;
    return [];
  }
}

async function writeLocalMessages(messages: CustomerMessageRecord[]) {
  await fs.mkdir(path.dirname(localMessagesPath), { recursive: true });
  await fs.writeFile(localMessagesPath, JSON.stringify(messages, null, 2), 'utf-8');
}

export async function readMessages() {
  if (hasBlobConfig()) {
    try {
      const result = await withBlobTimeout(get(MESSAGES_BLOB_PATH, { access: 'public' }));
      if (!result || result.statusCode !== 200 || !result.stream) {
        return readLocalMessages();
      }
      return normalizeMessages(JSON.parse(await streamToText(result.stream)));
    } catch (error) {
      console.warn('Vercel Blob messages read failed; using local fallback.', error);
      return readLocalMessages();
    }
  }

  return readLocalMessages();
}

export async function writeMessages(messages: CustomerMessageRecord[]) {
  const normalizedMessages = normalizeMessages(messages);

  if (hasBlobConfig()) {
    try {
      await withBlobTimeout(
        put(MESSAGES_BLOB_PATH, JSON.stringify(normalizedMessages, null, 2), {
          access: 'public',
          allowOverwrite: true,
          contentType: 'application/json',
          cacheControlMaxAge: 30,
        })
      );
      return normalizedMessages;
    } catch (error) {
      console.warn('Vercel Blob messages write failed; using local fallback.', error);
    }
  }

  await writeLocalMessages(normalizedMessages);
  return normalizedMessages;
}

export async function addMessage(input: Omit<CustomerMessageRecord, 'id' | 'date' | 'status'>) {
  const messages = await readMessages();
  const newMessage: CustomerMessageRecord = {
    ...input,
    id: `msg_${Date.now()}`,
    date: new Date().toISOString(),
    status: 'new',
  };

  await writeMessages([...messages, newMessage]);
  return newMessage;
}
