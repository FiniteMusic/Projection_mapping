
import type {
  Request,
  Response,
  NextFunction
} from "express";

import multer from "multer";
import path from "node:path";
import { randomUUID } from "node:crypto";

import {
  MEDIA_LIMITS,
  VIDEO_UPLOAD_LIMITS,
  supportedVideoInputExtensionSchema
} from "@projection/shared";

import {
  MEDIA_UPLOAD_DIRECTORY
} from "../services/media.service.js";

/**
 * Extensiones de imagen admitidas.
 */
const SUPPORTED_IMAGE_EXTENSIONS = new Set([
  ".jpg",
  ".jpeg",
  ".png",
  ".webp"
]);

/**
 * Error de formato preliminar.
 */
class UnsupportedUploadFormatError extends Error {
  constructor() {
    super("Unsupported upload format");
    this.name = "UnsupportedUploadFormatError";
  }
}

/**
 * Determina si la extensión corresponde
 * a una imagen admitida.
 */
function isImageExtension(
  originalName: string
): boolean {
  const extension = path
    .extname(originalName)
    .toLowerCase();

  return SUPPORTED_IMAGE_EXTENSIONS.has(
    extension
  );
}

/**
 * Configuración de almacenamiento en disco.
 */
const upload = multer({
  storage: multer.diskStorage({
    destination: MEDIA_UPLOAD_DIRECTORY,

    filename: (_req, _file, callback) => {
      callback(
        null,
        `projection-${randomUUID()}.tmp`
      );
    }
  }),

  limits: {
    fileSize: VIDEO_UPLOAD_LIMITS.maxBytes,
    files: 1,
    fields: 1,
    parts: 2,
    fieldSize: 4096,
    fieldNameSize: 100
  },

  fileFilter: (_req, file, callback) => {
    const extension = path
      .extname(file.originalname)
      .toLowerCase();

    const isImage =
      SUPPORTED_IMAGE_EXTENSIONS.has(extension);

    const isVideo =
      supportedVideoInputExtensionSchema
        .safeParse(extension).success;

    if (!isImage && !isVideo) {
      callback(
        new UnsupportedUploadFormatError()
      );

      return;
    }

    callback(null, true);
  }
});

/**
 * Recepción de un recurso multimedia.
 */
export function receiveMediaFile(
  req: Request,
  res: Response,
  next: NextFunction
): void {
  upload.single("file")(req, res, error => {

    if (error instanceof multer.MulterError) {

      if (error.code === "LIMIT_FILE_SIZE") {
        res.status(413).json({
          error: "FILE_TOO_LARGE",
          maxBytes: VIDEO_UPLOAD_LIMITS.maxBytes
        });

        return;
      }

      res.status(400).json({
        error: "UPLOAD_ERROR",
        code: error.code,
        message: error.message
      });

      return;
    }

    if (
      error instanceof UnsupportedUploadFormatError
    ) {
      res.status(415).json({
        error: "UNSUPPORTED_MEDIA_FORMAT"
      });

      return;
    }

    if (error) {
      next(error);
      return;
    }

    if (
      req.file &&
      isImageExtension(req.file.originalname) &&
      req.file.size > MEDIA_LIMITS.imageMaxBytes
    ) {
      // La limpieza se realiza antes de responder.
      void removeRejectedFile(req, res);
      return;
    }

    next();
  });
}

async function removeRejectedFile(
  req: Request,
  res: Response
): Promise<void> {
  try {
    if (req.file) {
      await import("node:fs/promises").then(
        ({ rm }) => rm(req.file!.path, {
          force: true
        })
      );
    }
  } catch (error) {
    console.error(
      "[MEDIA] Rejected upload cleanup failed:",
      error
    );
  }

  res.status(413).json({
    error: "FILE_TOO_LARGE",
    maxBytes: MEDIA_LIMITS.imageMaxBytes
  });
}
    