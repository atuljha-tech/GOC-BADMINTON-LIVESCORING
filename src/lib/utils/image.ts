/**
 * Client-side helper to resize & compress photos for AI Vision OCR.
 * Keeps text sharp (up to 1280px, min 32px) while keeping token usage low
 * and staying comfortably below serverless request size limits.
 */
export async function compressImageForVision(file: File, maxDim = 1280): Promise<string> {
  const allowed = new Set(['image/png', 'image/jpeg', 'image/jpg', 'image/webp']);
  if (!allowed.has(file.type.toLowerCase())) {
    throw new Error('Please upload a PNG, JPG, or WEBP image.');
  }
  if (file.size > 10 * 1024 * 1024) {
    throw new Error('Image must be under 10 MB.');
  }

  const rawUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') resolve(reader.result);
      else reject(new Error('Could not read the selected image.'));
    };
    reader.onerror = () => reject(new Error('Failed to read the selected image.'));
    reader.readAsDataURL(file);
  });

  return new Promise<string>((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      let width = img.width || maxDim;
      let height = img.height || maxDim;
      if (width > maxDim || height > maxDim) {
        if (width >= height) {
          height = Math.round((height * maxDim) / width);
          width = maxDim;
        } else {
          width = Math.round((width * maxDim) / height);
          height = maxDim;
        }
      }
      // Groq Vision requires at least 32px in each dimension
      const canvasW = Math.max(32, width);
      const canvasH = Math.max(32, height);
      const canvas = document.createElement('canvas');
      canvas.width = canvasW;
      canvas.height = canvasH;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        reject(new Error('Could not initialize image processor.'));
        return;
      }
      // White background avoids dark artifacts on transparent PNG screenshots
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, canvasW, canvasH);
      ctx.drawImage(
        img,
        Math.floor((canvasW - width) / 2),
        Math.floor((canvasH - height) / 2),
        width,
        height
      );
      resolve(canvas.toDataURL('image/jpeg', 0.85));
    };
    img.onerror = () => reject(new Error('Could not decode the selected image.'));
    img.src = rawUrl;
  });
}
