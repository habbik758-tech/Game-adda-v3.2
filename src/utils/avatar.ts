const AVATAR_DATA_URL_RE = /^data:image\/(png|jpeg|webp);base64,/;

export function getStoredAvatar(phone: string): string | null {
  try {
    const val = localStorage.getItem(`ga_avatar_${phone}`);
    if (val && AVATAR_DATA_URL_RE.test(val)) return val;
    return null;
  } catch {
    return null;
  }
}

export function saveStoredAvatar(phone: string, dataUrl: string): boolean {
  if (!AVATAR_DATA_URL_RE.test(dataUrl)) return false;
  try {
    localStorage.setItem(`ga_avatar_${phone}`, dataUrl);
    return true;
  } catch {
    return false;
  }
}

export function removeStoredAvatar(phone: string): void {
  try {
    localStorage.removeItem(`ga_avatar_${phone}`);
  } catch {
    // Ignore storage errors
  }
}

export function isSupportedAvatarFile(file: File): boolean {
  if (file.type === 'image/svg+xml') return false;
  return !file.type || file.type.startsWith('image/');
}

function renderCenteredSquare(img: HTMLImageElement, size: number, quality: number): string | null {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  const minDim = Math.min(img.naturalWidth || img.width, img.naturalHeight || img.height);
  if (minDim <= 0) return null;
  const sx = ((img.naturalWidth || img.width) - minDim) / 2;
  const sy = ((img.naturalHeight || img.height) - minDim) / 2;

  ctx.fillStyle = '#07060B';
  ctx.fillRect(0, 0, size, size);
  ctx.drawImage(img, sx, sy, minDim, minDim, 0, 0, size, size);

  const dataUrl = canvas.toDataURL('image/jpeg', quality);
  return AVATAR_DATA_URL_RE.test(dataUrl) ? dataUrl : null;
}

/**
 * Decodes arbitrarily large image files via object URL (avoiding huge base64
 * FileReader allocations) and downscales to a compact square JPEG avatar.
 */
export function compressImageToAvatar(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();

    const cleanup = () => {
      URL.revokeObjectURL(objectUrl);
    };

    img.onload = () => {
      try {
        const result =
          renderCenteredSquare(img, 256, 0.86) ?? renderCenteredSquare(img, 192, 0.78);
        cleanup();
        if (!result) {
          reject(new Error('Invalid image file.'));
          return;
        }
        resolve(result);
      } catch {
        cleanup();
        reject(new Error('Could not process this image.'));
      }
    };

    img.onerror = () => {
      cleanup();
      reject(new Error('Invalid image file.'));
    };

    img.src = objectUrl;
  });
}
