import { describe, expect, it } from "vitest";
import { parseVideoStatus } from "../server/drm";

describe("parseVideoStatus", () => {
  it("treats VdoCipher's ready video as ready, with its length", () => {
    expect(parseVideoStatus({ id: "x", status: "ready", length: 312.4 })).toEqual({ status: "ready", ready: true, failed: false, durationSec: 312 });
  });
  it("is case-insensitive and tolerates a wrapped video object", () => {
    expect(parseVideoStatus({ video: { status: "Ready", length: 60 } }).ready).toBe(true);
  });
  it("keeps queued / processing / pre-upload as not ready", () => {
    for (const s of ["Queued", "Processing", "PRE-Upload"]) expect(parseVideoStatus({ status: s }).ready).toBe(false);
  });
  it("flags failures", () => {
    expect(parseVideoStatus({ status: "Processing failed" }).failed).toBe(true);
  });
  it("never invents a duration or status", () => {
    expect(parseVideoStatus({})).toEqual({ status: "unknown", ready: false, failed: false, durationSec: null });
  });
});
