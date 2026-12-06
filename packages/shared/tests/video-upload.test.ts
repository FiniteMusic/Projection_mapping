
import {
  describe,
  expect,
  it
} from "vitest";

import {
  GIBIBYTE,
  MEDIA_LIMITS,
  VIDEO_UPLOAD_LIMITS,
  VIDEO_PROCESSING_CONFIG,
  SUPPORTED_VIDEO_INPUT_EXTENSIONS,
  SUPPORTED_VIDEO_INPUT_MIME_TYPES,
  supportedVideoInputExtensionSchema,
  supportedVideoInputMimeTypeSchema,
  supportedMediaMimeTypeSchema,
  videoInputSizeBytesSchema,
  videoUploadMetadataSchema
} from "../src/index.js";

describe("Advanced Video Upload", () => {

  describe("Storage limits", () => {

    it("defines exactly one GiB", () => {
      expect(GIBIBYTE).toBe(1073741824);
    });

    it("allows videos up to one GiB", () => {
      expect(VIDEO_UPLOAD_LIMITS.maxBytes)
        .toBe(1073741824);
    });

    it("preserves the image size limit", () => {
      expect(MEDIA_LIMITS.imageMaxBytes)
        .toBe(20 * 1024 * 1024);
    });

    it("preserves the current operational video limit", () => {
      expect(MEDIA_LIMITS.videoMaxBytes)
        .toBe(100 * 1024 * 1024);
    });

  });

  describe("Video input extensions", () => {

    it.each(SUPPORTED_VIDEO_INPUT_EXTENSIONS)(
      "accepts %s",
      (extension) => {
        expect(
          supportedVideoInputExtensionSchema
            .safeParse(extension).success
        ).toBe(true);
      }
    );

    it.each([
      ".exe",
      ".zip",
      ".jpg",
      ".mp3",
      ".pdf"
    ])("rejects %s", (extension) => {
      expect(
        supportedVideoInputExtensionSchema
          .safeParse(extension).success
      ).toBe(false);
    });

  });

  describe("Video input MIME types", () => {

    it.each(SUPPORTED_VIDEO_INPUT_MIME_TYPES)(
      "accepts %s",
      (mimeType) => {
        expect(
          supportedVideoInputMimeTypeSchema
            .safeParse(mimeType).success
        ).toBe(true);
      }
    );

    it.each([
      "image/png",
      "audio/mpeg",
      "application/pdf"
    ])("rejects %s", (mimeType) => {
      expect(
        supportedVideoInputMimeTypeSchema
          .safeParse(mimeType).success
      ).toBe(false);
    });

    it("preserves MP4 as the normalized video MIME", () => {
      expect(
        supportedMediaMimeTypeSchema
          .safeParse("video/mp4").success
      ).toBe(true);
    });

    it("rejects WebM as a normalized media MIME", () => {
      expect(
        supportedMediaMimeTypeSchema
          .safeParse("video/webm").success
      ).toBe(false);
    });

  });

  describe("Video input size", () => {

    it.each([
      100 * 1024 * 1024,
      500 * 1024 * 1024,
      GIBIBYTE
    ])("accepts %i bytes", (sizeBytes) => {
      expect(
        videoInputSizeBytesSchema
          .safeParse(sizeBytes).success
      ).toBe(true);
    });

    it.each([
      0,
      -1,
      1024.5,
      GIBIBYTE + 1,
      Infinity
    ])("rejects %s bytes", (sizeBytes) => {
      expect(
        videoInputSizeBytesSchema
          .safeParse(sizeBytes).success
      ).toBe(false);
    });

  });

  describe("Video upload metadata", () => {

    const validMetadata = {
      extension: ".mkv",
      mimeType: "video/x-matroska",
      sizeBytes: GIBIBYTE
    };

    it("accepts valid input metadata", () => {
      expect(
        videoUploadMetadataSchema
          .safeParse(validMetadata).success
      ).toBe(true);
    });

    it("accepts metadata without a declared MIME", () => {
      expect(
        videoUploadMetadataSchema.safeParse({
          extension: ".mov",
          sizeBytes: 1024
        }).success
      ).toBe(true);
    });

    it("rejects files larger than one GiB", () => {
      expect(
        videoUploadMetadataSchema.safeParse({
          ...validMetadata,
          sizeBytes: GIBIBYTE + 1
        }).success
      ).toBe(false);
    });

    it("rejects unknown properties", () => {
      expect(
        videoUploadMetadataSchema.safeParse({
          ...validMetadata,
          executable: true
        }).success
      ).toBe(false);
    });

  });

  describe("Video processing configuration", () => {

    it("uses MP4 as the output container", () => {
      expect(VIDEO_PROCESSING_CONFIG.outputExtension)
        .toBe(".mp4");

      expect(VIDEO_PROCESSING_CONFIG.outputMimeType)
        .toBe("video/mp4");
    });

    it("uses H.264 and AAC", () => {
      expect(VIDEO_PROCESSING_CONFIG.videoCodec)
        .toBe("h264");

      expect(VIDEO_PROCESSING_CONFIG.videoEncoder)
        .toBe("libx264");

      expect(VIDEO_PROCESSING_CONFIG.audioCodec)
        .toBe("aac");
    });

    it("uses the yuv420p pixel format", () => {
      expect(VIDEO_PROCESSING_CONFIG.pixelFormat)
        .toBe("yuv420p");
    });

    it("defines 4K UHD as the output limit", () => {
      expect(VIDEO_PROCESSING_CONFIG.maxWidth)
        .toBe(3840);

      expect(VIDEO_PROCESSING_CONFIG.maxHeight)
        .toBe(2160);
    });

    it("supports up to 60 FPS", () => {
      expect(VIDEO_PROCESSING_CONFIG.maxFrameRate)
        .toBe(60);
    });

    it("uses CRF 18", () => {
      expect(VIDEO_PROCESSING_CONFIG.crf)
        .toBe(18);
    });

    it("enables progressive playback optimization", () => {
      expect(VIDEO_PROCESSING_CONFIG.fastStart)
        .toBe(true);
    });

    it("limits concurrent processing jobs", () => {
      expect(VIDEO_PROCESSING_CONFIG.maxConcurrentJobs)
        .toBe(1);
    });

  });

});
