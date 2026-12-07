export const DICTATION_SECONDS = 45;
export const MAX_DICTATION_BYTES = 640_000;

export function audioExtension(mimeType: string): string | undefined {
  switch (mimeType.split(';')[0].trim().toLowerCase()) {
    case 'audio/webm': return 'webm';
    case 'audio/mp4': return 'm4a';
    case 'audio/ogg': return 'ogg';
    case 'audio/wav':
    case 'audio/wave':
    case 'audio/x-wav': return 'wav';
  }
}
