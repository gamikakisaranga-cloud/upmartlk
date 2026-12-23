import sharp from 'sharp';

export type WatermarkFormat = 'jpg' | 'png' | 'webp';

export async function watermarkImage(buffer: Buffer, format: WatermarkFormat) {
  const metadata = await sharp(buffer, { failOn: 'error' }).metadata();
  if (!metadata.width || !metadata.height) {
    throw new Error('Image dimensions could not be read.');
  }

  const isSideways = metadata.orientation != null && [5, 6, 7, 8].includes(metadata.orientation);
  const width = isSideways ? metadata.height : metadata.width;
  const height = isSideways ? metadata.width : metadata.height;
  const margin = Math.floor(Math.min(width, height) * 0.02);
  const fontSize = Math.max(2, Math.min(42, Math.floor(Math.min(width, height) * 0.08), Math.floor((width - margin * 2) / 7)));
  const padding = Math.max(1, Math.round(fontSize * 0.4));
  const textWidth = Math.ceil(fontSize * 5.2);
  const watermarkWidth = textWidth + padding * 2;
  const watermarkHeight = fontSize + padding * 2;
  const left = Math.max(margin, width - watermarkWidth - margin);
  const top = Math.max(margin, height - watermarkHeight - margin);
  const watermark = Buffer.from(
    `<svg width="${width}" height="${height}" xmlns="http://www.w3.org/2000/svg"><rect x="${left}" y="${top}" width="${watermarkWidth}" height="${watermarkHeight}" rx="${padding}" fill="#1E232A" fill-opacity="0.72"/><text x="${left + padding}" y="${top + padding + fontSize}" font-family="Arial, sans-serif" font-size="${fontSize}" font-weight="700" fill="#FFFFFF" textLength="${textWidth}" lengthAdjust="spacingAndGlyphs">UpMart.lk</text></svg>`,
  );
  const image = sharp(buffer, { failOn: 'error' })
    .rotate()
    .composite([{ input: watermark, left: 0, top: 0 }]);

  if (format === 'jpg') return image.jpeg({ quality: 90 }).toBuffer();
  if (format === 'webp') return image.webp({ quality: 90 }).toBuffer();
  return image.png().toBuffer();
}
