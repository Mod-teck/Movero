'use strict';

const fs = require('fs');
const fsp = fs.promises; // TASK-13: non-blocking I/O
const path = require('path');
const crypto = require('crypto');
const logger = require('../config/logger');

// file-type is ESM-only from v17+. We use dynamic import.
let fileTypeFromFile;

/**
 * Initialise the ESM file-type module.
 * Must be called once at startup (see server.js).
 */
const init = async () => {
  const mod = await import('file-type');
  fileTypeFromFile = mod.fileTypeFromFile;
};

const ALLOWED_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);

// Map validated MIME to canonical extension — never trust the original
const MIME_TO_EXT = {
  'image/jpeg': '.jpg',
  'image/png': '.png',
  'image/webp': '.webp',
};

/**
 * Generate a cryptographically random filename with a safe extension
 * derived from validated MIME type (not from the user-supplied name).
 *
 * Prevents path traversal attacks like `../../../etc/passwd.jpg`.
 *
 * @param {string} validatedMime - The MIME type confirmed by magic byte check
 * @returns {string} Safe filename (e.g. `a1b2c3d4-e5f6-7890-abcd-ef1234567890.jpg`)
 */
const generateSafeFilename = (validatedMime) => {
  const ext = MIME_TO_EXT[validatedMime] || '.bin';
  return `${crypto.randomUUID()}${ext}`;
};

/**
 * Post-upload middleware:
 *   1. Validates magic bytes (not trusting MIME or extension)
 *   2. Renames the file to a cryptographically random, safe filename
 *   3. Strips EXIF / metadata via sharp (re-encodes the file in-place)
 *   4. Rejects and deletes suspicious files
 *
 * Supports both req.file (single upload) and req.files (array upload).
 * STEP 5: Extended to validate product and item images, not only payment proofs.
 */
const validateAndSanitizeUpload = async (req, res, next) => {
  // Collect all uploaded files from either multer mode
  const files = req.files?.length
    ? req.files
    : req.file
    ? [req.file]
    : [];

  // If no file was uploaded, let the controller decide whether that is an error
  if (!files.length) return next();

  try {
    for (const file of files) {
      const filePath = file.path;

      // 1. Magic byte check
      const type = fileTypeFromFile ? await fileTypeFromFile(filePath) : null;

      if (!type || !ALLOWED_TYPES.has(type.mime)) {
        await fsp.unlink(filePath).catch(() => {}); // TASK-13: non-blocking
        logger.warn('File upload rejected: invalid magic bytes', {
          ip: req.ip,
          claimed: file.mimetype,
          actual: type ? type.mime : 'unknown',
          originalName: file.originalname,
        });
        return res.status(400).json({
          success: false,
          message: 'نوع الملف غير مسموح. يُسمح فقط بصور JPEG و PNG و WebP.',
        });
      }

      // 2. Rename to a safe, random filename (prevents path traversal)
      const safeFilename = generateSafeFilename(type.mime);
      const safeFilePath = path.join(path.dirname(filePath), safeFilename);

      await fsp.rename(filePath, safeFilePath);

      // Update the multer file object so downstream controllers use the safe path
      file.filename = safeFilename;
      file.path = safeFilePath;

      // 3. Strip metadata + re-encode via sharp (non-blocking)
      try {
        const sharp = require('sharp');
        const sanitizedBuffer = await sharp(safeFilePath)
          .rotate()
          .resize(1200, 1200, { fit: 'inside', withoutEnlargement: true })
          .toBuffer();
        await fsp.writeFile(safeFilePath, sanitizedBuffer); // TASK-13: non-blocking write
      } catch (sharpErr) {
        logger.warn('sharp processing failed, keeping original', {
          error: sharpErr.message,
        });
      }
    }

    next();
  } catch (err) {
    // On any processing failure, delete ALL uploaded files in this request
    for (const file of files) {
      await fsp.unlink(file.path).catch(() => {}); // TASK-13: non-blocking cleanup
    }
    logger.error('File processing error', { error: err.message });
    return res.status(500).json({
      success: false,
      message: 'فشل في معالجة الملف.',
    });
  }
};

module.exports = { init, validateAndSanitizeUpload, generateSafeFilename };
