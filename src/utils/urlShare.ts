export type SharePayload =
  | {
      mode: 'single';
      content: string;
      filename?: string;
    }
  | {
      mode: 'compare';
      left: string;
      right: string;
      leftName?: string;
      rightName?: string;
    };

export interface EncodedShareResult {
  hash: string;
  compressed: boolean;
  length: number;
}

const SINGLE_PARAM = 'data';
const COMPARE_PARAM = 'compare';
export const MAX_RECOMMENDED_URL_LENGTH = 8000;

function bytesToBase64Url(bytes: Uint8Array): string {
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  const b64 = btoa(binary);
  return b64.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

function base64UrlToBytes(b64url: string): Uint8Array {
  const padded = b64url.replace(/-/g, '+').replace(/_/g, '/');
  const padLen = (4 - (padded.length % 4)) % 4;
  const binary = atob(padded + '='.repeat(padLen));
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

async function compressUtf8(input: string): Promise<{ encoded: string; compressed: boolean }> {
  const rawBytes = new TextEncoder().encode(input);

  if (typeof CompressionStream !== 'undefined') {
    try {
      const stream = new CompressionStream('deflate-raw');
      const outputPromise = new Response(stream.readable).arrayBuffer();
      const writer = stream.writable.getWriter();
      await writer.write(rawBytes);
      await writer.close();
      const buf = await outputPromise;
      const compressedBytes = new Uint8Array(buf);
      if (compressedBytes.length < rawBytes.length) {
        return { encoded: `z:${bytesToBase64Url(compressedBytes)}`, compressed: true };
      }
    } catch {
      // Fallback to raw base64url when compression stream is unavailable
    }
  }

  return { encoded: `u:${bytesToBase64Url(rawBytes)}`, compressed: false };
}

async function decompressUtf8(encoded: string): Promise<string | null> {
  try {
    if (encoded.startsWith('z:')) {
      if (typeof DecompressionStream === 'undefined') return null;
      const bytes = base64UrlToBytes(encoded.slice(2));
      const stream = new DecompressionStream('deflate-raw');
      const outputPromise = new Response(stream.readable).arrayBuffer();
      const writer = stream.writable.getWriter();
      const copy = new Uint8Array(bytes.byteLength);
      copy.set(bytes);
      await writer.write(copy);
      await writer.close();
      const buf = await outputPromise;
      return new TextDecoder().decode(buf);
    }

    if (encoded.startsWith('u:')) {
      const bytes = base64UrlToBytes(encoded.slice(2));
      return new TextDecoder().decode(bytes);
    }

    // Legacy unprefixed raw base64url fallback
    const bytes = base64UrlToBytes(encoded);
    return new TextDecoder().decode(bytes);
  } catch {
    return null;
  }
}

export async function encodeSharePayload(
  payload: SharePayload,
  minifySingle = false,
): Promise<EncodedShareResult> {
  let normalizedPayload: SharePayload = payload;
  if (minifySingle && payload.mode === 'single') {
    try {
      const minified = JSON.stringify(JSON.parse(payload.content));
      normalizedPayload = { ...payload, content: minified };
    } catch {
      // Keep original text if invalid JSON so drafts can still be shared
    }
  }

  const jsonEnvelope = JSON.stringify(normalizedPayload);
  const { encoded, compressed } = await compressUtf8(jsonEnvelope);
  const key = payload.mode === 'compare' ? COMPARE_PARAM : SINGLE_PARAM;
  const hash = `#${key}=${encodeURIComponent(encoded)}`;

  return {
    hash,
    compressed,
    length: hash.length,
  };
}

export async function decodeSharePayloadFromHash(hash: string): Promise<SharePayload | null> {
  const cleaned = hash.startsWith('#') ? hash.slice(1) : hash;
  if (!cleaned) return null;

  const params = new URLSearchParams(cleaned);
  const raw = params.get(COMPARE_PARAM) ?? params.get(SINGLE_PARAM);
  if (!raw) return null;

  const decodedText = await decompressUtf8(raw);
  if (!decodedText) return null;

  try {
    const parsed = JSON.parse(decodedText) as Partial<SharePayload>;
    if (parsed.mode === 'single' && typeof parsed.content === 'string') {
      return {
        mode: 'single',
        content: parsed.content,
        filename: typeof parsed.filename === 'string' ? parsed.filename : undefined,
      };
    }
    if (
      parsed.mode === 'compare' &&
      typeof parsed.left === 'string' &&
      typeof parsed.right === 'string'
    ) {
      return {
        mode: 'compare',
        left: parsed.left,
        right: parsed.right,
        leftName: typeof parsed.leftName === 'string' ? parsed.leftName : undefined,
        rightName: typeof parsed.rightName === 'string' ? parsed.rightName : undefined,
      };
    }
    return null;
  } catch {
    return null;
  }
}

export function buildShareUrl(currentHref: string, hash: string): string {
  const url = new URL(currentHref);
  url.hash = hash;
  return url.toString();
}
