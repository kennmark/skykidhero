import AppError
  from "../../shared/utils/AppError.js";

import {
  findPublishedSeasons,
  findPublishedSeasonBySlug,
  findPublishedSeasonByNumber,
  findSeasonById,
  findSeasonByCode,
  findSeasonBySlug,
  findSeasonByNumber,
  findAdminSeasons,
  createSeason,
  updateSeason,
} from "./season.repository.js";
import { fileTypeFromBuffer } from "file-type";
import {
  deleteImageFromCloudinary,
  uploadSeasonMediaToCloudinary,
} from "../../services/cloudinary.service.js";

const MAX_IMAGE_SIZE = 5 * 1024 * 1024;

const ALLOWED_IMAGE_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/gif",
]);

async function validateSeasonImageBuffer(file) {
  if (!file?.buffer) {
    throw new AppError(
      400,
      "Image file is required.",
    );
  }

  if (file.size > MAX_IMAGE_SIZE) {
    throw new AppError(
      400,
      "Image must not exceed 5 MB.",
    );
  }

  const detectedType =
    await fileTypeFromBuffer(file.buffer);

  if (
    !detectedType ||
    !ALLOWED_IMAGE_TYPES.has(
      detectedType.mime,
    )
  ) {
    throw new AppError(
      400,
      "Invalid image file type.",
    );
  }

  return detectedType;
}

async function safelyDeleteSeasonCloudinaryImage(publicId) {
  if (!publicId) return;

  try {
    await deleteImageFromCloudinary(publicId);
  } catch (error) {
    // A Cloudinary cleanup failure should not undo a successful DB update.
    console.error(
      `Failed to delete Season image ${publicId} from Cloudinary:`,
      error.message,
    );
  }
}

export async function uploadSeasonMediaService(
  id,
  mediaType,
  file,
) {
  const season = await findSeasonById(id);

  if (!season) {
    throw new AppError(
      404,
      "Season not found.",
    );
  }

  if (mediaType !== "banner" && mediaType !== "icon") {
    throw new AppError(
      400,
      "Invalid Season media type.",
    );
  }

  await validateSeasonImageBuffer(file);

  const uploadedImage =
    await uploadSeasonMediaToCloudinary(
      file.buffer,
      {
        seasonSlug: season.slug,
        slot: mediaType,
      },
    );

  const isBanner = mediaType === "banner";
  const urlField = isBanner ? "image" : "iconImage";
  const publicIdField = isBanner
    ? "imagePublicId"
    : "iconImagePublicId";

  const oldPublicId = season[publicIdField];

  let updatedSeason;

  try {
    updatedSeason = await updateSeason(
      id,
      {
        [urlField]: uploadedImage.url,
        [publicIdField]: uploadedImage.publicId,
      },
    );
  } catch (error) {
    // Remove the new upload if the database update did not succeed.
    await safelyDeleteSeasonCloudinaryImage(
      uploadedImage.publicId,
    );
    throw error;
  }

  // Remove the previous asset only after the DB points to the new one.
  if (oldPublicId && oldPublicId !== uploadedImage.publicId) {
    await safelyDeleteSeasonCloudinaryImage(oldPublicId);
  }

  return updatedSeason;
}

export async function removeSeasonMediaService(
  id,
  mediaType,
) {
  const season = await findSeasonById(id);

  if (!season) {
    throw new AppError(
      404,
      "Season not found.",
    );
  }

  if (mediaType !== "banner" && mediaType !== "icon") {
    throw new AppError(
      400,
      "Invalid Season media type.",
    );
  }

  const isBanner = mediaType === "banner";
  const urlField = isBanner ? "image" : "iconImage";
  const publicIdField = isBanner
    ? "imagePublicId"
    : "iconImagePublicId";

  const oldPublicId = season[publicIdField];

  if (!season[urlField] && !oldPublicId) {
    return season;
  }

  // Clear the database reference first so the UI reflects the removal.
  const updatedSeason = await updateSeason(
    id,
    {
      [urlField]: null,
      [publicIdField]: null,
    },
  );

  await safelyDeleteSeasonCloudinaryImage(oldPublicId);

  return updatedSeason;
}

export async function getPublishedSeasonsService() {
  return findPublishedSeasons();
}

export async function getPublishedSeasonBySlugService(slug) {
  const season = await findPublishedSeasonBySlug(slug);

  if (!season) {
    throw new AppError(
      404,
      "Season not found."
    );
  }

  return season;
}

export async function getPublishedSeasonByNumberService(number) {
  const season = await findPublishedSeasonByNumber(number);

  if (!season) {
    throw new AppError(
      404,
      "Season not found."
    );
  }

  return season;
}

export async function getAdminSeasonsService() {
  return findAdminSeasons();
}

export async function getAdminSeasonService(id) {
  const season = await findSeasonById(id);

  if (!season) {
    throw new AppError(
      404,
      "Season not found."
    );
  }

  return season;
}

export async function createSeasonService(data) {
  const existingCode = await findSeasonByCode(data.code);

  if (existingCode) {
    throw new AppError(
      409,
      "A Season with this code already exists."
    );
  }

  const existingSlug = await findSeasonBySlug(data.slug);

  if (existingSlug) {
    throw new AppError(
      409,
      "A Season with this slug already exists."
    );
  }

  const existingNumber = await findSeasonByNumber(data.number);

  if (existingNumber) {
    throw new AppError(
      409,
      "A Season with this number already exists."
    );
  }

  return createSeason(data);
}

export async function updateSeasonService(id, data) {
  const existing = await findSeasonById(id);

  if (!existing) {
    throw new AppError(
      404,
      "Season not found."
    );
  }

  if (
    data.code !== undefined &&
    data.code !== existing.code
  ) {
    const duplicateCode = await findSeasonByCode(data.code);

    if (
      duplicateCode &&
      duplicateCode.id !== id
    ) {
      throw new AppError(
        409,
        "A Season with this code already exists."
      );
    }
  }

  if (
    data.slug !== undefined &&
    data.slug !== existing.slug
  ) {
    const duplicateSlug = await findSeasonBySlug(data.slug);

    if (
      duplicateSlug &&
      duplicateSlug.id !== id
    ) {
      throw new AppError(
        409,
        "A Season with this slug already exists."
      );
    }
  }

  if (
    data.number !== undefined &&
    data.number !== existing.number
  ) {
    const duplicateNumber =
      await findSeasonByNumber(data.number);

    if (
      duplicateNumber &&
      duplicateNumber.id !== id
    ) {
      throw new AppError(
        409,
        "A Season with this number already exists."
      );
    }
  }

  return updateSeason(id, data);
}