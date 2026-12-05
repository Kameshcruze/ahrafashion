import { useRef, useState, type DragEvent, type ChangeEvent } from 'react';
import {
  GripVertical,
  ImagePlus,
  Loader2,
  RotateCcw,
  Star,
  Trash2,
  UploadCloud,
  CheckCircle2,
  AlertCircle,
  X,
} from 'lucide-react';
import type { UploadFolder } from '../../types/database';
import { useAdminAuth } from '../../context/AdminAuthContext';
import { useToast } from '../../context/ToastContext';
import { adminDeleteMedia, uploadWebpMediaPipeline } from '../../lib/adminApi';
import { prepareAndConvertImageStages } from '../../lib/imageUploadPipeline';
import { getImageUrl } from '../../lib/storage';
import { formatFileSize, reorderArray } from '../../utils/adminHelpers';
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
  file: File;
  fileName: string;
  originalSize: number;
  webpSize?: number;
  progress: number;
  stage: string;
  status: 'uploading' | 'success' | 'error';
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

export function ImageUploader({
  folder,
  value,
  onChange,
  multiple = true,
  label = 'Upload Photos',
  helperText = 'Drag & drop photos here (JPG, PNG, WebP, or HEIC, up to 10 MB each). Converted to WebP automatically.',
}: ImageUploaderProps) {
  const { token } = useAdminAuth();
  const { showToast } = useToast();
  const inputRef = useRef<HTMLInputElement | null>(null);
  const latestValueRef = useRef<UploadedImageItem[]>(value);
  latestValueRef.current = value;

  const [isDragOver, setIsDragOver] = useState(false);
  const [tasks, setTasks] = useState<ActiveUploadTask[]>([]);
  const [removingId, setRemovingId] = useState<string | null>(null);
  const [dragIndex, setDragIndex] = useState<number | null>(null);

  const updateTask = (id: string, patch: Partial<ActiveUploadTask>) => {
    setTasks((prev) => prev.map((t) => (t.id === id ? { ...t, ...patch } : t)));
  };

  const dismissTask = (id: string) => {
    setTasks((prev) => prev.filter((t) => t.id !== id));
  };

  const appendUploadedItem = (item: UploadedImageItem, activeToken: string) => {
    const current = latestValueRef.current;
    if (multiple) {
      const merged = [...current, item];
      if (!merged.some((x) => x.is_main) && merged.length > 0) {
        merged[0] = { ...merged[0], is_main: true };
      }
      latestValueRef.current = merged;
      onChange(merged);
    } else {
      const prevSingle = current[0];
      if (prevSingle?.media_id) {
        adminDeleteMedia(activeToken, prevSingle.media_id).catch(() => {});
      }
      const next = [{ ...item, is_main: true }];
      latestValueRef.current = next;
      onChange(next);
    }
  };

  const runUploadForSingleTask = async (taskId: string, file: File, activeToken: string) => {
    updateTask(taskId, {
      progress: 8,
      stage: 'Validating file…',
      status: 'uploading',
      error: undefined,
    });

    try {
      // Stages (a) validation, (b) main WebP conversion, (c) 480px thumbnail WebP conversion
      const converted = await prepareAndConvertImageStages({
        file,
        onProgress: (percent, stage) => updateTask(taskId, { progress: percent, stage }),
      });

      updateTask(taskId, {
        webpSize: converted.mainBlob.size,
        progress: 35,
        stage: 'Requesting signed upload URL…',
      });

      // Stages (d) Edge Function, (e) main upload, (f) thumbnail upload, (g) register_media RPC
      const registered = await uploadWebpMediaPipeline({
        token: activeToken,
        folder,
        mainBlob: converted.mainBlob,
        thumbBlob: converted.thumbBlob,
        width: converted.width,
        height: converted.height,
        onProgress: (percent, stage) => updateTask(taskId, { progress: percent, stage }),
      });

      const uploadedItem: UploadedImageItem = {
        media_id: registered.media_id,
        storage_path: registered.storage_path,
        thumb_path: registered.thumb_path,
        is_main: false,
        preview_url: registered.preview_url ?? null,
        original_size: file.size,
        webp_size: registered.size_bytes,
      };

      appendUploadedItem(uploadedItem, activeToken);

      updateTask(taskId, {
        progress: 100,
        status: 'success',
        stage: `Uploaded · ${formatFileSize(file.size)} → ${formatFileSize(registered.size_bytes)} WebP`,
        webpSize: registered.size_bytes,
      });

      return true;
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed at step: Upload (unknown error)';
      // Keep progress bar at the stage where it failed instead of jumping to 100%
      setTasks((prev) =>
        prev.map((t) =>
          t.id === taskId
            ? {
                ...t,
                status: 'error',
                stage: 'Failed',
                error: msg,
                progress: Math.min(t.progress, 95),
              }
            : t,
        ),
      );
      showToast({ type: 'error', title: `Upload failed: ${file.name}`, description: msg });
      return false;
    }
  };

  const processFiles = async (rawFiles: FileList | File[]) => {
    if (!token) {
      showToast({ type: 'error', title: 'Session required', description: 'Please sign in again.' });
      return;
    }

    const fileArray = Array.from(rawFiles);
    if (fileArray.length === 0) return;

    const toProcess = multiple ? fileArray : [fileArray[0]];
    let successCount = 0;

    for (const file of toProcess) {
      const taskId = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      setTasks((prev) => [
        ...prev,
        {
          id: taskId,
          file,
          fileName: file.name,
          originalSize: file.size,
          progress: 5,
          stage: 'Starting…',
          status: 'uploading',
        },
      ]);

      const ok = await runUploadForSingleTask(taskId, file, token);
      if (ok) successCount += 1;
    }

    if (successCount > 0) {
      showToast({
        type: 'success',
        title:
          successCount === 1
            ? 'Photo uploaded successfully'
            : `${successCount} photos uploaded successfully`,
      });
    }
  };

  const handleRetryTask = async (task: ActiveUploadTask) => {
    if (!token) {
      showToast({ type: 'error', title: 'Session required', description: 'Please sign in again.' });
      return;
    }
    const ok = await runUploadForSingleTask(task.id, task.file, token);
    if (ok) {
      showToast({ type: 'success', title: 'Photo uploaded successfully' });
    }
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
        title: 'Photo removed',
        description: 'The photo has been deleted.',
      });
    } catch (err) {
      showToast({
        type: 'error',
        title: 'Delete failed',
        description: err instanceof Error ? err.message : 'Could not remove photo. Please try again.',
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
            {value.length} {value.length === 1 ? 'photo' : 'photos'}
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

      {/* Per-File Upload Progress, Success Tick, and Error + Retry */}
      {tasks.length > 0 && (
        <div className="space-y-2" aria-live="polite">
          {tasks.map((task) => (
            <div
              key={task.id}
              className={`bg-card border rounded-[4px] p-3 text-xs space-y-1.5 ${
                task.status === 'error'
                  ? 'border-error/30 bg-error-bg'
                  : task.status === 'success'
                    ? 'border-border-strong bg-beige'
                    : 'border-border'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-bold text-espresso truncate flex items-center gap-1.5">
                  {task.status === 'error' ? (
                    <AlertCircle className="w-4 h-4 text-error shrink-0" aria-hidden="true" />
                  ) : task.status === 'success' ? (
                    <CheckCircle2 className="w-4 h-4 text-success shrink-0" aria-hidden="true" />
                  ) : (
                    <Loader2 className="w-4 h-4 text-gold-dark animate-spin shrink-0" aria-hidden="true" />
                  )}
                  <span className="truncate">{task.fileName}</span>
                </span>

                <div className="flex items-center gap-2 shrink-0">
                  <span className="text-muted tabular-nums">
                    {task.status === 'success' ? 'Done' : `${task.progress}%`}
                  </span>
                  {task.status === 'error' && (
                    <button
                      type="button"
                      onClick={() => void handleRetryTask(task)}
                      className="inline-flex items-center gap-1 px-2 py-0.5 rounded-[4px] bg-primary text-cream text-[11px] font-bold hover:bg-chocolate transition-colors"
                    >
                      <RotateCcw className="w-3 h-3" aria-hidden="true" />
                      <span>Retry</span>
                    </button>
                  )}
                  {task.status !== 'uploading' && (
                    <button
                      type="button"
                      onClick={() => dismissTask(task.id)}
                      aria-label={`Dismiss status for ${task.fileName}`}
                      className="p-0.5 text-muted hover:text-espresso"
                    >
                      <X className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                  )}
                </div>
              </div>

              <div className="w-full h-1.5 rounded-full bg-beige overflow-hidden">
                <div
                  className={`h-full transition-all duration-200 ${
                    task.status === 'error'
                      ? 'bg-error'
                      : task.status === 'success'
                        ? 'bg-success'
                        : 'bg-gold-dark'
                  }`}
                  style={{ width: `${task.progress}%` }}
                />
              </div>

              <div className="flex items-start justify-between gap-2">
                <p
                  className={`text-[11px] break-words ${
                    task.status === 'error'
                      ? 'text-error font-bold'
                      : task.status === 'success'
                        ? 'text-success font-bold'
                        : 'text-muted'
                  }`}
                >
                  {task.error || task.stage}
                </p>
                {task.webpSize != null && task.status === 'uploading' && (
                  <span className="text-[11px] text-muted tabular-nums shrink-0">
                    {formatFileSize(task.originalSize)} → {formatFileSize(task.webpSize)}
                  </span>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Uploaded Images Gallery with Drag Reorder, Set Main & Delete */}
      {value.length > 0 && (
        <div
          className={`grid gap-3 ${
            multiple ? 'grid-cols-2 sm:grid-cols-3 md:grid-cols-4' : 'grid-cols-1 max-w-[220px]'
          }`}
        >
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
                      alt={`Uploaded photo ${idx + 1}`}
                      loading="lazy"
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <StorageImage
                      storagePath={item.storage_path}
                      alt={`Uploaded photo ${idx + 1}`}
                      fallbackLabel={`Photo ${idx + 1}`}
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

                <div className="p-2 space-y-1.5 bg-card">
                  {item.original_size != null && item.webp_size != null && (
                    <p className="text-[10px] text-muted tabular-nums flex items-center gap-1">
                      <CheckCircle2 className="w-3 h-3 text-success shrink-0" aria-hidden="true" />
                      <span>
                        {formatFileSize(item.original_size)} → {formatFileSize(item.webp_size)}
                      </span>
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
