"use client";

import { useState, type ChangeEvent } from "react";
import { Download, Loader2, Upload } from "lucide-react";
import type { FileCategory } from "@/types/domain";

export function R2FileUploader({
  category,
  relatedEntityType,
  relatedEntityId,
  brandId,
  label = "Upload file to R2",
  onUploaded,
}: {
  category: FileCategory;
  relatedEntityType: "brand" | "content" | "shoot" | "approval" | "invoice" | "expense";
  relatedEntityId: string;
  brandId?: string;
  label?: string;
  onUploaded: (file: { fileId: string; filename: string }) => void;
}) {
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [uploadedName, setUploadedName] = useState<string | null>(null);

  async function handleFileChange(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;

    setError(null);
    setUploading(true);
    try {
      const urlRes = await fetch("/api/v1/files/upload-url", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          filename: file.name,
          mimeType: file.type || "application/octet-stream",
          sizeBytes: file.size,
          category,
          relatedEntityType,
          relatedEntityId,
          brandId,
        }),
      });
      if (!urlRes.ok) {
        const p = (await urlRes.json()) as { error?: { message?: string } };
        throw new Error(p.error?.message || "Failed to obtain upload URL.");
      }

      const { data } = (await urlRes.json()) as {
        data: { fileId: string; uploadUrl: string };
      };

      const putRes = await fetch(data.uploadUrl, {
        method: "PUT",
        headers: { "Content-Type": file.type || "application/octet-stream" },
        body: file,
      });
      if (!putRes.ok) {
        throw new Error(`R2 upload failed with status ${putRes.status}. Check bucket CORS.`);
      }

      const completeRes = await fetch("/api/v1/files/complete", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ fileId: data.fileId }),
      });
      if (!completeRes.ok) {
        const p = (await completeRes.json()) as { error?: { message?: string } };
        throw new Error(p.error?.message || "Failed to finalize upload.");
      }

      setUploadedName(file.name);
      onUploaded({ fileId: data.fileId, filename: file.name });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Upload failed.");
    } finally {
      setUploading(false);
    }
  }

  return (
    <div className="space-y-1.5">
      <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-[var(--border-strong)] bg-white px-3 py-1.5 text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]">
        {uploading ? (
          <Loader2 className="h-3.5 w-3.5 animate-spin text-[var(--tcu-blue)]" />
        ) : (
          <Upload className="h-3.5 w-3.5 text-[var(--tcu-blue)]" />
        )}
        <span>{uploading ? "Uploading to R2..." : label}</span>
        <input
          type="file"
          className="sr-only"
          disabled={uploading}
          onChange={handleFileChange}
        />
      </label>
      {uploadedName ? (
        <div className="text-[11px] font-medium text-emerald-700">Uploaded: {uploadedName}</div>
      ) : null}
      {error ? <div className="text-[11px] text-rose-700">{error}</div> : null}
    </div>
  );
}

export function R2DownloadButton({
  fileId,
  label = "Open Uploaded File",
}: {
  fileId: string;
  label?: string;
}) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleDownload() {
    setError(null);
    setLoading(true);
    try {
      const res = await fetch(`/api/v1/files/${fileId}/download-url`);
      if (!res.ok) {
        const p = (await res.json()) as { error?: { message?: string } };
        throw new Error(p.error?.message || "Failed to generate download link.");
      }
      const { data } = (await res.json()) as { data: { downloadUrl: string } };
      window.open(data.downloadUrl, "_blank", "noopener,noreferrer");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Download failed.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div>
      <button
        type="button"
        disabled={loading}
        onClick={handleDownload}
        className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border-strong)] bg-white px-3 py-1.5 text-xs font-medium text-[var(--tcu-navy)] hover:bg-[var(--bg-subtle)] disabled:opacity-60"
      >
        <Download className="h-3.5 w-3.5 text-[var(--tcu-blue)]" />
        {loading ? "Generating link..." : label}
      </button>
      {error ? <div className="mt-1 text-[11px] text-rose-700">{error}</div> : null}
    </div>
  );
}
