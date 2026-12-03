import { useRef, useState, type DragEvent, type ChangeEvent } from 'react';
import {
  GripVertical,
  ImagePlus,
  Loader2,
  Star,
  Trash2,
  UploadCloud,
  CheckCircle2,
  AlertCircle,
} from 'lucide-react';
import type { UploadFolder } from '../../types/database';
import { useAdminAuth } from '../../context/AdminAuthContext';
import { useToast } from '../../context/ToastContext';
import { adminDeleteMedia, uploadWebpMediaPipeline } from '../../lib/adminApi';
import { getImageUrl } from '../../lib/storage';
import {
  computeResizedDimensions,
  formatFileSize,
  MAX_MAIN_IMAGE_DIMENSION,
  MAX_THUMB_DIMENSION,
  reorderArray,
  validateRawImageFile,
  WEBP_QUALITY,
} from '../../utils/adminHelpers';
import { StorageImage } from '../ui/StorageImage';

export interface UploadedImageItem {
  media_id: string;
  storage_path: string;
  thumb_path: string | null;
  is_main: boolean;
  preview_url?: string | null;
  original_size?: number;
  webp_size?: number;
}

interface ActiveUploadTask {
  id: string;
  fileName: string;
  originalSize: number;
  webpSize?: number;
  progress: number;
  stage: string;
  error?: string;
}

interface ImageUploaderProps {
  folder: UploadFolder;
  value: UploadedImageItem[];
  onChange: (items: UploadedImageItem[]) => void;
  multiple?: boolean;
  label?: string;
  helperText?: string;
}

async function decodeImageSource(file: File): Promise<{
  source: CanvasImageSource;
  width: number;
  height: number;
  cleanup: () => void;
}> {
  if (typeof createImageBitmap === 'function') {
    try {
      const bitmap = await createImageBitmap(file);
      return {
        source: bitmap,
        width: bitmap.width,
        height: bitmap.height,
        cleanup: () => bitmap.close(),
      };
    } catch {
      // Fallback to HTMLImageElement below
    }
  }

  const objectUrl = URL.createObjectURL(file);
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      resolve({
        source: img,
        width: img.naturalWidth || img.width,
        height: img.naturalHeight || img.height,
        cleanup: () => URL.revokeObjectURL(objectUrl),
      });
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(
        new Error(
          `Could not decode "${file.name}". If uploading HEIC on a browser without native HEIC support, please convert to JPG/PNG/WebP first.`,
        ),
      );
    };
    img.src = objectUrl;
  });
}

async function renderCanvasToWebpBlob(
  source: CanvasImageSource,
  width: number,
  height: number,
  quality: number,
): Promise<Blob> {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Browser canvas context is unavailable.');
  }
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(source, 0, 0, width, height);

  return new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (!blob) {
          reject(new Error('Failed to encode WebP image from canvas.'));
          return;
        }
        resolve(blob);
      },
      'image/webp',
      quality,
    );
  });
}

async function convertFileToWebpPair(file: File): Promise<{
  mainBlob: Blob;
  thumbBlob: Blob;
  width: number;
  height: number;
}> {
  const decoded = await decodeImageSource(file);
  try {
    const mainDims = computeResizedDimensions(
      decoded.width,
      decoded.height,
      MAX_MAIN_IMAGE_DIMENSION,
    );
    const thumbDims = computeResizedDimensions(
      decoded.width,
      decoded.height,
      MAX_THUMB_DIMENSION,
    );

    const [mainBlob, thumbBlob] = await Promise.all([
      renderCanvasToWebpBlob(decoded.source, mainDims.width, mainDims.height, WEBP_QUALITY),
      renderCanvasToWebpBlob(decoded.source, thumbDims.width, thumbDims.height, WEBP_QUALITY),
    ]);

    return {
      mainBlob,
      thumbBlob,
      width: mainDims.width,
      height: mainDims.height,
    };
  } finally {
    decoded.cleanup();
  }
}

export function ImageUploader({
  folder,
  value,
  onChange,
  multiple = true,
  label = 'Upload Images',
  helperText = 'Drag & drop JPG, PNG, WebP, or HEIC (max 10 MB each). Auto-converted to WebP (max 1600px + 480px thumb).',
}: ImageUploaderProps) {
  const { token } = useAdminAuth();
  const { showToast } = useToast();
  const inputRef = useRef<HTMLInputElement | null>(null);

  const [isDragOver, setIsDragOver] = useState(false);
  const [tasks, setTasks] = useState<ActiveUploadTask[]>([]);
  const [removingId, setRemovingId] = useState<string | null>(null);
  const [dragIndex, setDragIndex] = useState<number | null>(null);

  const updateTask = (id: string, patch: Partial<ActiveUploadTask>) => {
    setTasks((prev) => prev.map((t) => (t.id === id ? { ...t, ...patch } : t)));
  };

  const processFiles = async (rawFiles: FileList | File[]) => {
    if (!token) {
      showToast({ type: 'error', title: 'Session required', description: 'Please sign in again.' });
      return;
    }

    const fileArray = Array.from(rawFiles);
    if (fileArray.length === 0) return;

    const toProcess = multiple ? fileArray : [fileArray[0]];
    const newlyUploaded: UploadedImageItem[] = [];

    for (const file of toProcess) {
      const validation = validateRawImageFile(file);
      if (!validation.valid) {
        showToast({ type: 'error', title: 'Invalid Image', description: validation.error });
        continue;
      }

      const taskId = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      setTasks((prev) => [
        ...prev,
        {
          id: taskId,
          fileName: file.name,
          originalSize: file.size,
          progress: 12,
          stage: 'Converting to WebP (1600px + 480px thumb)…',
        },
      ]);

      try {
        const converted = await convertFileToWebpPair(file);
        updateTask(taskId, {
          webpSize: converted.mainBlob.size,
          progress: 30,
          stage: `Converted (${formatFileSize(file.size)} → ${formatFileSize(converted.mainBlob.size)})`,
        });

        const registered = await uploadWebpMediaPipeline({
          token,
          folder,
          mainBlob: converted.mainBlob,
          thumbBlob: converted.thumbBlob,
          width: converted.width,
          height: converted.height,
          onProgress: (percent, stage) => updateTask(taskId, { progress: percent, stage }),
        });

        newlyUploaded.push({
          media_id: registered.media_id,
          storage_path: registered.storage_path,
          thumb_path: registered.thumb_path,
          is_main: false,
          preview_url: registered.preview_url ?? null,
          original_size: file.size,
          webp_size: registered.size_bytes,
        });
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Upload failed.';
        updateTask(taskId, { error: msg, stage: 'Failed', progress: 100 });
        showToast({ type: 'error', title: `Failed: ${file.name}`, description: msg });
      }
    }

    if (newlyUploaded.length > 0) {
      if (multiple) {
        const merged = [...value, ...newlyUploaded];
        if (!merged.some((item) => item.is_main) && merged.length > 0) {
          merged[0] = { ...merged[0], is_main: true };
        }
        onChange(merged);
      } else {
        // Replace single image (delete previous media if any)
        const prevSingle = value[0];
        if (prevSingle?.media_id) {
          adminDeleteMedia(token, prevSingle.media_id).catch(() => {});
        }
        onChange([{ ...newlyUploaded[0], is_main: true }]);
      }
      showToast({
        type: 'success',
        title: `${newlyUploaded.length} WebP ${newlyUploaded.length === 1 ? 'image' : 'images'} uploaded`,
      });
    }

    // Auto-clear completed tasks after a brief moment so user sees size savings
    setTimeout(() => {
      setTasks((prev) => prev.filter((t) => Boolean(t.error)));
    }, 3500);
  };

  const handleInputChange = (e: ChangeEvent<HTMLInputElement>) => {
    if (e.target.files) {
      void processFiles(e.target.files);
      e.target.value = '';
    }
  };

  const handleDropZoneDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragOver(false);
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      void processFiles(e.dataTransfer.files);
    }
  };

  const handleSetMain = (mediaId: string) => {
    onChange(
      value.map((item) => ({
        ...item,
        is_main: item.media_id === mediaId,
      })),
    );
  };

  const handleRemove = async (item: UploadedImageItem) => {
    if (!token) return;
    setRemovingId(item.media_id);
    try {
      await adminDeleteMedia(token, item.media_id);
      const remaining = value.filter((x) => x.media_id !== item.media_id);
      if (remaining.length > 0 && !remaining.some((x) => x.is_main)) {
        remaining[0] = { ...remaining[0], is_main: true };
      }
      onChange(remaining);
      showToast({
        type: 'info',
        title: 'Image removed',
        description: 'Media record and WebP storage files deleted.',
      });
    } catch (err) {
      showToast({
        type: 'error',
        title: 'Delete failed',
        description: err instanceof Error ? err.message : 'Could not delete image.',
      });
    } finally {
      setRemovingId(null);
    }
  };

  const handleCardDrop = (targetIndex: number) => {
    if (dragIndex === null || dragIndex === targetIndex) {
      setDragIndex(null);
      return;
    }
    onChange(reorderArray(value, dragIndex, targetIndex));
    setDragIndex(null);
  };

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <span className="block text-xs font-bold uppercase tracking-[0.08em] text-espresso">
          {label}
        </span>
        {value.length > 0 && (
          <span className="text-[11px] text-muted">
            {value.length} {value.length === 1 ? 'image' : 'images'} (WebP only)
          </span>
        )}
      </div>

      {/* Dropzone */}
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setIsDragOver(true);
        }}
        onDragLeave={() => setIsDragOver(false)}
        onDrop={handleDropZoneDrop}
        className={`rounded-[6px] border-2 border-dashed p-5 text-center transition-colors ${
          isDragOver
            ? 'border-gold bg-beige/70'
            : 'border-border bg-cream/60 hover:border-gold/70'
        }`}
      >
        <input
          ref={inputRef}
          type="file"
          multiple={multiple}
          accept="image/jpeg,image/png,image/webp,image/heic,image/heif,.heic,.heif"
          onChange={handleInputChange}
          className="hidden"
          aria-label={label}
        />

        <UploadCloud className="w-8 h-8 text-gold-dark mx-auto mb-2" strokeWidth={1.6} aria-hidden="true" />
        <p className="text-sm font-bold text-espresso">
          Drag &amp; drop images here, or{' '}
          <button
            type="button"
            onClick={() => inputRef.current?.click()}
            className="text-gold-dark underline hover:text-primary"
          >
            browse files
          </button>
        </p>
        <p className="mt-1 text-xs text-muted max-w-md mx-auto">{helperText}</p>
      </div>

      {/* Active Upload Progress & Before/After Size Savings */}
      {tasks.length > 0 && (
        <div className="space-y-2">
          {tasks.map((task) => {
            const savingsPct =
              task.webpSize && task.originalSize > 0
                ? Math.max(0, Math.round((1 - task.webpSize / task.originalSize) * 100))
                : null;
            return (
              <div
                key={task.id}
                className="bg-card border border-border rounded-[4px] p-3 text-xs space-y-1.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-bold text-espresso truncate flex items-center gap-1.5">
                    {task.error ? (
                      <AlertCircle className="w-3.5 h-3.5 text-error shrink-0" aria-hidden="true" />
                    ) : task.progress >= 100 ? (
                      <CheckCircle2 className="w-3.5 h-3.5 text-success shrink-0" aria-hidden="true" />
                    ) : (
                      <Loader2 className="w-3.5 h-3.5 text-gold-dark animate-spin shrink-0" aria-hidden="true" />
                    )}
                    <span className="truncate">{task.fileName}</span>
                  </span>
                  <span className="text-muted tabular-nums shrink-0">
                    {formatFileSize(task.originalSize)}
                    {task.webpSize !== undefined && (
                      <>
                        {' '}
                        → <strong className="text-success">{formatFileSize(task.webpSize)}</strong>
                        {savingsPct !== null && ` (-${savingsPct}%)`}
                      </>
                    )}
                  </span>
                </div>

                <div className="w-full h-1.5 rounded-full bg-beige overflow-hidden">
                  <div
                    className={`h-full transition-all duration-200 ${
                      task.error ? 'bg-error' : 'bg-gold-dark'
                    }`}
                    style={{ width: `${task.progress}%` }}
                  />
                </div>
                <p className={`text-[11px] ${task.error ? 'text-error font-bold' : 'text-muted'}`}>
                  {task.error || task.stage}
                </p>
              </div>
            );
          })}
        </div>
      )}

      {/* Uploaded Images Gallery with Drag Reorder, Set Main & Delete */}
      {value.length > 0 && (
        <div className={`grid gap-3 ${multiple ? 'grid-cols-2 sm:grid-cols-3 md:grid-cols-4' : 'grid-cols-1 max-w-[220px]'}`}>
          {value.map((item, idx) => {
            const resolvedUrl = item.preview_url || getImageUrl(item.storage_path);
            const isRemoving = removingId === item.media_id;
            return (
              <div
                key={item.media_id}
                draggable={multiple}
                onDragStart={() => setDragIndex(idx)}
                onDragOver={(e) => {
                  if (multiple) e.preventDefault();
                }}
                onDrop={() => {
                  if (multiple) handleCardDrop(idx);
                }}
                className={`group relative bg-card border rounded-[6px] overflow-hidden shadow-[var(--shadow-card)] transition-all ${
                  item.is_main ? 'border-gold ring-1 ring-gold/40' : 'border-border'
                } ${dragIndex === idx ? 'opacity-50' : ''}`}
              >
                <div className="aspect-square bg-cream relative overflow-hidden">
                  {resolvedUrl ? (
                    <img
                      src={resolvedUrl}
                      alt={item.storage_path}
                      loading="lazy"
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <StorageImage
                      storagePath={item.storage_path}
                      alt={item.storage_path}
                      fallbackLabel={`Image ${idx + 1}`}
                      loading="lazy"
                    />
                  )}

                  {multiple && (
                    <span
                      title="Drag to reorder"
                      className="absolute top-2 left-2 p-1 rounded-[4px] bg-black/55 text-cream cursor-grab"
                    >
                      <GripVertical className="w-3.5 h-3.5" aria-hidden="true" />
                    </span>
                  )}

                  {item.is_main && (
                    <span className="absolute top-2 right-2 px-2 py-0.5 rounded-[4px] bg-gold-dark text-cream text-[10px] font-bold uppercase tracking-wider">
                      Main
                    </span>
                  )}
                </div>

                {/* Compression summary & action buttons */}
                <div className="p-2 space-y-1.5 bg-card">
                  {item.original_size && item.webp_size && (
                    <p className="text-[10px] text-muted tabular-nums truncate">
                      {formatFileSize(item.original_size)} →{' '}
                      <span className="text-success font-bold">{formatFileSize(item.webp_size)}</span>
                    </p>
                  )}

                  <div className="flex items-center justify-between gap-1.5">
                    {multiple ? (
                      <button
                        type="button"
                        onClick={() => handleSetMain(item.media_id)}
                        disabled={item.is_main}
                        className={`flex-1 py-1 px-1.5 rounded-[4px] text-[11px] font-bold inline-flex items-center justify-center gap-1 border transition-colors ${
                          item.is_main
                            ? 'bg-beige text-gold-dark border-gold/40 cursor-default'
                            : 'bg-cream text-espresso border-border hover:border-gold'
                        }`}
                      >
                        <Star className="w-3 h-3" aria-hidden="true" />
                        <span>{item.is_main ? 'Main' : 'Set Main'}</span>
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => inputRef.current?.click()}
                        className="flex-1 py-1 px-2 rounded-[4px] text-[11px] font-bold inline-flex items-center justify-center gap-1 bg-cream text-espresso border border-border hover:border-gold"
                      >
                        <ImagePlus className="w-3 h-3" aria-hidden="true" />
                        <span>Replace</span>
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => handleRemove(item)}
                      disabled={isRemoving}
                      aria-label={`Remove image ${idx + 1}`}
                      className="p-1.5 rounded-[4px] border border-border text-muted hover:text-error hover:border-error/50 disabled:opacity-50 transition-colors"
                    >
                      {isRemoving ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                      ) : (
                        <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                      )}
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
