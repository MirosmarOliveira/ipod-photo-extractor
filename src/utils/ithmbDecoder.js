import JSZip from 'jszip';

/**
 * Detecta o formato nativo do arquivo .ithmb (mesma lógica do extrair.py)
 * com suporte a override manual caso o arquivo tenha sido renomeado.
 */
export function detectIthmbFormat(fileName, mode = 'auto') {
  if (mode === '1093') {
    return { width: 512, height: 512, isPrimary: true, code: '1093' };
  }
  if (mode === '1092') {
    return { width: 80, height: 80, isPrimary: false, code: '1092' };
  }

  const upper = fileName.toUpperCase();
  if (upper.includes('1093')) {
    return { width: 512, height: 512, isPrimary: true, code: '1093' };
  }
  if (upper.includes('1092')) {
    return { width: 80, height: 80, isPrimary: false, code: '1092' };
  }
  return null;
}

/**
 * Decodifica uma imagem RGB565 little-endian para RGBA (Uint8ClampedArray).
 */
function decodeRgb565ToRgba(dataView, byteOffset, totalPixels) {
  const rgba = new Uint8ClampedArray(totalPixels * 4);
  for (let i = 0; i < totalPixels; i++) {
    const p = dataView.getUint16(byteOffset + i * 2, true);
    const pos = i * 4;
    rgba[pos] = (((p >> 11) & 0x1f) * 255) / 31 | 0;
    rgba[pos + 1] = (((p >> 5) & 0x3f) * 255) / 63 | 0;
    rgba[pos + 2] = ((p & 0x1f) * 255) / 31 | 0;
    rgba[pos + 3] = 255;
  }
  return rgba;
}

/**
 * Equivalente seguro de cortar_bordas_pretas_seguro() do extrair.py:
 * ImageChops.add(diff, diff, 2.0, -25) mantém apenas pixels com algum canal > 25,
 * aplicando o corte somente se restar mais de 40% da largura e altura originais.
 */
function findSafeCropBox(rgba, width, height, threshold = 25) {
  let minX = width;
  let minY = height;
  let maxX = -1;
  let maxY = -1;

  for (let y = 0; y < height; y++) {
    const rowOffset = y * width * 4;
    for (let x = 0; x < width; x++) {
      const pos = rowOffset + x * 4;
      if (rgba[pos] > threshold || rgba[pos + 1] > threshold || rgba[pos + 2] > threshold) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }

  if (maxX >= minX && maxY >= minY) {
    const cropW = maxX - minX + 1;
    const cropH = maxY - minY + 1;
    if (cropW > width * 0.4 && cropH > height * 0.4) {
      return { x: minX, y: minY, w: cropW, h: cropH };
    }
  }

  return { x: 0, y: 0, w: width, h: height };
}

/**
 * Gera kernel Gaussiano 1D normalizado para blur separável (Unsharp Mask).
 */
function buildGaussianKernel(radius) {
  const sigma = Math.max(0.5, radius);
  const half = Math.max(1, Math.ceil(sigma * 2));
  const size = half * 2 + 1;
  const kernel = new Float32Array(size);
  let sum = 0;

  for (let i = -half; i <= half; i++) {
    const val = Math.exp(-(i * i) / (2 * sigma * sigma));
    kernel[i + half] = val;
    sum += val;
  }
  for (let i = 0; i < size; i++) {
    kernel[i] /= sum;
  }
  return { kernel, half };
}

/**
 * Aplica Unsharp Mask equivalente a ImageFilter.UnsharpMask(radius=1.5, percent=120, threshold=3).
 */
function applyUnsharpMask(imageData, radius = 1.5, percent = 120, threshold = 3) {
  const { width, height, data } = imageData;
  const { kernel, half } = buildGaussianKernel(radius);
  const amount = percent / 100;
  const len = width * height * 4;

  const temp = new Float32Array(len);
  const blurred = new Float32Array(len);

  // Passada horizontal
  for (let y = 0; y < height; y++) {
    const row = y * width;
    for (let x = 0; x < width; x++) {
      let r = 0;
      let g = 0;
      let b = 0;
      for (let k = -half; k <= half; k++) {
        const sx = Math.min(width - 1, Math.max(0, x + k));
        const idx = (row + sx) * 4;
        const w = kernel[k + half];
        r += data[idx] * w;
        g += data[idx + 1] * w;
        b += data[idx + 2] * w;
      }
      const out = (row + x) * 4;
      temp[out] = r;
      temp[out + 1] = g;
      temp[out + 2] = b;
    }
  }

  // Passada vertical
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      let r = 0;
      let g = 0;
      let b = 0;
      for (let k = -half; k <= half; k++) {
        const sy = Math.min(height - 1, Math.max(0, y + k));
        const idx = (sy * width + x) * 4;
        const w = kernel[k + half];
        r += temp[idx] * w;
        g += temp[idx + 1] * w;
        b += temp[idx + 2] * w;
      }
      const out = (y * width + x) * 4;
      blurred[out] = r;
      blurred[out + 1] = g;
      blurred[out + 2] = b;
    }
  }

  // Combinar original + detalhe acima do threshold
  for (let i = 0; i < len; i += 4) {
    for (let c = 0; c < 3; c++) {
      const orig = data[i + c];
      const diff = orig - blurred[i + c];
      if (Math.abs(diff) >= threshold) {
        const val = orig + diff * amount;
        data[i + c] = val < 0 ? 0 : val > 255 ? 255 : val | 0;
      }
    }
  }

  return imageData;
}

function canvasToPngBlob(canvas) {
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) resolve(blob);
      else reject(new Error('Falha ao gerar PNG no canvas.'));
    }, 'image/png');
  });
}

function yieldToMain() {
  return new Promise((resolve) => setTimeout(resolve, 0));
}

/**
 * Extrai todas as fotos de um arquivo .ithmb no navegador.
 */
export async function extractIthmbFile(file, options, callbacks = {}, signal = null) {
  const {
    removeBorders = true,
    upscalePrimary = true,
    scaleFactor = 2,
    applySharpen = true,
    formatMode = 'auto',
  } = options;

  const { onPhoto, onProgress } = callbacks;

  const format = detectIthmbFormat(file.name, formatMode);
  if (!format) {
    return {
      skipped: true,
      fileName: file.name,
      extractedCount: 0,
    };
  }

  const { width, height, isPrimary, code } = format;
  const totalPixels = width * height;
  const bytesPerImage = totalPixels * 2;

  const buffer = await file.arrayBuffer();
  const dataView = new DataView(buffer);
  const totalImages = Math.floor(buffer.byteLength / bytesPerImage);

  const folderName = file.name.replace(/\.ithmb$/i, '');

  const srcCanvas = document.createElement('canvas');
  srcCanvas.width = width;
  srcCanvas.height = height;
  const srcCtx = srcCanvas.getContext('2d', { willReadFrequently: true });

  const outCanvas = document.createElement('canvas');
  const outCtx = outCanvas.getContext('2d', { willReadFrequently: true });

  let extractedCount = 0;

  for (let i = 0; i < totalImages; i++) {
    if (signal?.aborted) {
      break;
    }

    const offset = i * bytesPerImage;
    const rgba = decodeRgb565ToRgba(dataView, offset, totalPixels);

    const crop = removeBorders
      ? findSafeCropBox(rgba, width, height, 25)
      : { x: 0, y: 0, w: width, h: height };

    const srcImageData = new ImageData(rgba, width, height);
    srcCtx.putImageData(srcImageData, 0, 0);

    const shouldUpscale = isPrimary && upscalePrimary && scaleFactor > 1;
    const outW = shouldUpscale ? crop.w * scaleFactor : crop.w;
    const outH = shouldUpscale ? crop.h * scaleFactor : crop.h;

    outCanvas.width = outW;
    outCanvas.height = outH;
    outCtx.imageSmoothingEnabled = true;
    outCtx.imageSmoothingQuality = 'high';
    outCtx.clearRect(0, 0, outW, outH);
    outCtx.drawImage(srcCanvas, crop.x, crop.y, crop.w, crop.h, 0, 0, outW, outH);

    if (shouldUpscale && applySharpen) {
      const upscaledData = outCtx.getImageData(0, 0, outW, outH);
      applyUnsharpMask(upscaledData, 1.5, 120, 3);
      outCtx.putImageData(upscaledData, 0, 0);
    }

    const blob = await canvasToPngBlob(outCanvas);
    const url = URL.createObjectURL(blob);
    const num = String(i + 1).padStart(4, '0');
    const photoFileName = `foto_${num}.png`;

    extractedCount += 1;

    if (onPhoto) {
      onPhoto({
        id: `${folderName}-${num}-${Date.now()}-${i}`,
        sourceFile: file.name,
        folderName,
        fileName: photoFileName,
        index: i + 1,
        code,
        isPrimary,
        originalWidth: width,
        originalHeight: height,
        width: outW,
        height: outH,
        sizeBytes: blob.size,
        blob,
        url,
      });
    }

    if (onProgress) {
      onProgress({
        fileName: file.name,
        current: i + 1,
        total: totalImages,
      });
    }

    // Libera o thread principal a cada imagem para manter a UI fluida
    await yieldToMain();
  }

  return {
    skipped: false,
    fileName: file.name,
    folderName,
    code,
    extractedCount,
    totalImages,
  };
}

/**
 * Empacota todas as fotos extraídas em um arquivo .zip preservando subpastas por .ithmb.
 */
export async function buildZipArchive(photos, onZipProgress) {
  const zip = new JSZip();
  const root = zip.folder('Fotos_Extraidas_HD');

  for (const photo of photos) {
    const sub = root.folder(photo.folderName);
    sub.file(photo.fileName, photo.blob);
  }

  return zip.generateAsync(
    {
      type: 'blob',
      compression: 'STORE', // PNGs já são comprimidos; STORE é instantâneo
    },
    (metadata) => {
      if (onZipProgress) {
        onZipProgress(Math.round(metadata.percent));
      }
    }
  );
}

export function formatBytes(bytes) {
  if (!bytes) return '0 B';
  const units = ['B', 'KB', 'MB', 'GB'];
  const idx = Math.min(units.length - 1, Math.floor(Math.log(bytes) / Math.log(1024)));
  const val = bytes / 1024 ** idx;
  return `${val.toFixed(idx === 0 ? 0 : 1)} ${units[idx]}`;
}
