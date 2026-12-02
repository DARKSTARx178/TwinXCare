export function normalizeRemoteImageUrl(value: unknown): string {
  if (typeof value !== 'string') return '';

  const link = value.trim();
  if (!link) return '';

  const driveFileId = link.match(/\/d\/([^/?]+)/)?.[1];
  if (driveFileId) {
    return `https://drive.google.com/uc?export=view&id=${encodeURIComponent(driveFileId)}`;
  }

  return link;
}
