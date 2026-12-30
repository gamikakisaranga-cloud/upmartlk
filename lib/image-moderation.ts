import * as tf from '@tensorflow/tfjs';
import { load } from 'nsfwjs/core';
import { MobileNetV2Model } from 'nsfwjs/models/mobilenet_v2';
import sharp from 'sharp';
import { withTransaction } from '@/lib/mysql';

const IMAGE_SIZE = 224;
const ADULT_THRESHOLDS = {
  Porn: 0.55,
  Hentai: 0.55,
  Sexy: 0.8,
} as const;
export const ADULT_IMAGE_VIOLATION_LIMIT = 4;

export class AdultImageDetectedError extends Error {
  constructor() {
    super('Adult content was detected in an uploaded image.');
    this.name = 'AdultImageDetectedError';
  }
}

export class ImageModerationUnavailableError extends Error {
  constructor(readonly cause: unknown) {
    super('The local image moderation model could not check this image.');
    this.name = 'ImageModerationUnavailableError';
  }
}

let modelPromise: ReturnType<typeof load> | null = null;

function getModel() {
  if (!modelPromise) {
    modelPromise = (async () => {
      if (!await tf.setBackend('cpu')) throw new Error('TensorFlow CPU backend is unavailable.');
      await tf.ready();
      tf.enableProdMode();
      return load('MobileNetV2', { modelDefinitions: [MobileNetV2Model] });
    })().catch((error: unknown) => {
      modelPromise = null;
      throw new ImageModerationUnavailableError(error);
    });
  }
  return modelPromise;
}

export async function assertImageIsAllowed(buffer: Buffer) {
  let imageData: Buffer;
  let channels: number;
  try {
    const decoded = await sharp(buffer, { failOn: 'error', limitInputPixels: 25_000_000 })
      .rotate()
      .removeAlpha()
      .toColourspace('srgb')
      .resize(IMAGE_SIZE, IMAGE_SIZE, { fit: 'fill' })
      .raw()
      .toBuffer({ resolveWithObject: true });
    imageData = decoded.data;
    channels = decoded.info.channels;
  } catch (error) {
    throw new ImageModerationUnavailableError(error);
  }
  if (channels !== 3) {
    throw new ImageModerationUnavailableError(new Error('The image could not be converted to RGB.'));
  }

  let tensor: tf.Tensor3D | undefined;
  try {
    const model = await getModel();
    tensor = tf.tensor3d(
      new Uint8Array(imageData),
      [IMAGE_SIZE, IMAGE_SIZE, 3],
      'int32',
    );
    const predictions = await model.classify(tensor);
    const isAdult = predictions.some(({ className, probability }) => {
      const threshold = Object.entries(ADULT_THRESHOLDS).find(([name]) => name === className)?.[1];
      return threshold !== undefined && probability >= threshold;
    });
    if (isAdult) throw new AdultImageDetectedError();
  } catch (error) {
    if (error instanceof AdultImageDetectedError || error instanceof ImageModerationUnavailableError) throw error;
    throw new ImageModerationUnavailableError(error);
  } finally {
    tensor?.dispose();
  }
}

export async function recordAdultImageViolation(userId: string) {
  return withTransaction(async (connection) => {
    const [rows] = await connection.execute(
      'SELECT image_moderation_strikes AS strikes FROM users WHERE id = ? FOR UPDATE',
      [userId],
    );
    const user = Array.isArray(rows) ? rows[0] as { strikes: number | string } | undefined : undefined;
    if (!user) throw new Error('Cannot record an image violation for a missing account.');

    const strikes = Number(user.strikes) + 1;
    const blocked = strikes >= ADULT_IMAGE_VIOLATION_LIMIT;
    await connection.execute(
      `UPDATE users
       SET image_moderation_strikes = ?, is_active = CASE WHEN ? THEN FALSE ELSE is_active END
       WHERE id = ?`,
      [strikes, blocked, userId],
    );
    return { strikes, blocked };
  });
}
