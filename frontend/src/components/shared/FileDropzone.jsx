import { FileUp } from 'lucide-react';
import { useId, useRef, useState } from 'react';
import { cn } from '@/lib/cn';

/**
 * Drag-and-drop or click-to-browse file input. Validation of type and size
 * happens on the server; `accept` only guides the browser picker.
 */
export function FileDropzone({ accept, onFile, disabled, title = 'Drop a file here', hint, progress, className }) {
  const inputId = useId();
  const inputRef = useRef(null);
  const [dragging, setDragging] = useState(false);

  const handle = (files) => {
    const file = files?.[0];
    if (file && !disabled) onFile(file);
  };

  return (
    <label
      htmlFor={inputId}
      onDragOver={(e) => {
        e.preventDefault();
        setDragging(true);
      }}
      onDragLeave={() => setDragging(false)}
      onDrop={(e) => {
        e.preventDefault();
        setDragging(false);
        handle(e.dataTransfer.files);
      }}
      className={cn(
        'relative flex cursor-pointer flex-col items-center justify-center rounded-lg border border-dashed px-6 py-8 text-center transition-colors',
        dragging ? 'border-accent bg-accent-soft/50' : 'border-line-strong bg-white hover:border-ink/40',
        disabled && 'pointer-events-none opacity-60',
        className,
      )}
    >
      <FileUp className="h-6 w-6 text-muted" aria-hidden />
      <span className="mt-3 text-sm font-medium text-ink">{title}</span>
      <span className="mt-1 text-xs text-muted">{hint ?? 'or click to browse'}</span>
      {progress > 0 && progress < 100 && (
        <span className="absolute inset-x-6 bottom-3 h-1 overflow-hidden rounded-full bg-line">
          <span className="block h-full bg-accent transition-[width]" style={{ width: `${progress}%` }} />
        </span>
      )}
      <input
        ref={inputRef}
        id={inputId}
        type="file"
        accept={accept}
        className="sr-only"
        disabled={disabled}
        onChange={(e) => {
          handle(e.target.files);
          e.target.value = '';
        }}
      />
    </label>
  );
}
