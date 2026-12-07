export const MAX_SCAN_IMAGE_BYTES = 5 * 1024 * 1024; // 5 MB

export const SUPPORTED_IMAGE_MIME_TYPES = [
  'image/jpeg',
  'image/png',
  'image/webp',
] as const;

export type SupportedImageMimeType = (typeof SUPPORTED_IMAGE_MIME_TYPES)[number];

export class ImageValidationError extends Error {
  readonly statusCode: 400 | 413 | 415;

  constructor(message: string, statusCode: 400 | 413 | 415) {
    super(message);
    this.name = 'ImageValidationError';
    this.statusCode = statusCode;
  }
}

export function detectImageSignature(bytes: Uint8Array): SupportedImageMimeType | null {
  if (bytes.length < 12) return null;

  // JPEG: FF D8 FF
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return 'image/jpeg';
  }

  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47 &&
    bytes[4] === 0x0d &&
    bytes[5] === 0x0a &&
    bytes[6] === 0x1a &&
    bytes[7] === 0x0a
  ) {
    return 'image/png';
  }

  // WebP: "RIFF" .... "WEBP"
  const riff =
    bytes[0] === 0x52 && bytes[1] === 0x49 && bytes[2] === 0x46 && bytes[3] === 0x46;
  const webp =
    bytes[8] === 0x57 && bytes[9] === 0x45 && bytes[10] === 0x42 && bytes[11] === 0x50;
  if (riff && webp) {
    return 'image/webp';
  }

  return null;
}

export function mimeToExtension(mime: SupportedImageMimeType): 'jpg' | 'png' | 'webp' {
  switch (mime) {
    case 'image/jpeg':
      return 'jpg';
    case 'image/png':
      return 'png';
    case 'image/webp':
      return 'webp';
  }
}

export function validateScanImageBytes(
  bytes: Uint8Array,
  declaredMimeType?: string | null
): { mimeType: SupportedImageMimeType; byteLength: number } {
  if (!bytes || bytes.byteLength === 0) {
    throw new ImageValidationError('Uploaded image is empty.', 400);
  }

  if (bytes.byteLength > MAX_SCAN_IMAGE_BYTES) {
    throw new ImageValidationError(
      `Image exceeds the ${(MAX_SCAN_IMAGE_BYTES / (1024 * 1024)).toFixed(0)} MB maximum upload limit.`,
      413
    );
  }

  const normalizedDeclared = declaredMimeType?.toLowerCase().trim() || null;
  if (
    normalizedDeclared &&
    !SUPPORTED_IMAGE_MIME_TYPES.includes(normalizedDeclared as SupportedImageMimeType)
  ) {
    throw new ImageValidationError(
      'Unsupported image format. Upload a JPEG, PNG, or WebP photograph.',
      415
    );
  }

  const detectedMime = detectImageSignature(bytes);
  if (!detectedMime) {
    throw new ImageValidationError(
      'File contents do not match a valid JPEG, PNG, or WebP image.',
      415
    );
  }

  if (normalizedDeclared && normalizedDeclared !== detectedMime) {
    throw new ImageValidationError(
      'Image MIME type does not match actual file signature.',
      415
    );
  }

  return {
    mimeType: detectedMime,
    byteLength: bytes.byteLength,
  };
}

export function validateEvidenceFileBytes(
  bytes: Uint8Array,
  declaredMimeType?: string | null
): { mimeType: SupportedImageMimeType | 'application/pdf'; ext: 'jpg' | 'png' | 'webp' | 'pdf' } {
  if (!bytes || bytes.byteLength === 0) {
    throw new ImageValidationError('Evidence file is empty.', 400);
  }

  if (bytes.byteLength > MAX_SCAN_IMAGE_BYTES) {
    throw new ImageValidationError(
      `Evidence file exceeds the ${(MAX_SCAN_IMAGE_BYTES / (1024 * 1024)).toFixed(0)} MB limit.`,
      413
    );
  }

  // PDF signature: "%PDF-"
  const isPdf =
    bytes.length >= 5 &&
    bytes[0] === 0x25 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x44 &&
    bytes[3] === 0x46 &&
    bytes[4] === 0x2d;

  const normalizedDeclared = declaredMimeType?.toLowerCase().trim() || null;
  if (isPdf) {
    if (normalizedDeclared && normalizedDeclared !== 'application/pdf') {
      throw new ImageValidationError('Evidence MIME type does not match PDF signature.', 415);
    }
    return { mimeType: 'application/pdf', ext: 'pdf' };
  }

  const imageValidated = validateScanImageBytes(bytes, declaredMimeType);
  return {
    mimeType: imageValidated.mimeType,
    ext: mimeToExtension(imageValidated.mimeType),
  };
}
