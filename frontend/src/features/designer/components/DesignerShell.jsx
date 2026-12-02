import { extractVariables, instantiateTemplate } from '@pressworks/shared';
import { ArrowLeft, Circle, Eye, ImagePlus, LayoutTemplate, Minus, PanelRight, Pencil, Plus, Redo2, Square, Type, Undo2, X } from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { TemplatePreview, sampleRow } from '@/components/shared/Artwork';
import { Button, Modal, SegmentedControl, Spinner, Tooltip, useToast } from '@/components/ui';
import { cn } from '@/lib/cn';
import { assetApi } from '@/services';
import { useDesignerState } from '../hooks/useDesignerState';
import { createElement, newId, safeArea } from '../lib/geometry';
import { DesignerCanvas } from './DesignerCanvas';
import { DocumentPanel } from './DocumentPanel';
import { PropertiesPanel } from './PropertiesPanel';

const ZOOMS = [0.5, 0.75, 1, 1.5, 2, 3];
const isTyping = (target) => ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName) || target.isContentEditable;

/** Icon + short visible caption; the tooltip carries the full action name. */
function ToolButton({ icon: Icon, label, caption, onClick, disabled, busy }) {
  return (
    // On the phone bottom bar the eight tools share the width evenly instead of overflowing at 320px.
    <Tooltip content={label} side="top" className="max-md:min-w-0 max-md:flex-1">
      <button
        type="button"
        onClick={onClick}
        disabled={disabled || busy}
        aria-label={label}
        className="flex h-12 w-12 flex-col max-md:w-full items-center justify-center gap-0.5 rounded-md text-ink-2 transition-colors hover:bg-sunken hover:text-ink active:bg-line disabled:opacity-40"
      >
        {busy ? <Spinner className="h-4 w-4" /> : <Icon className="h-[18px] w-[18px]" aria-hidden />}
        {caption && <span className="text-[10px] leading-none font-medium">{caption}</span>}
      </button>
    </Tooltip>
  );
}

/**
 * The web-to-print editor used by customers (new designs and proof revisions)
 * and by administrators (template authoring). Pages supply the document and
 * the primary actions through `renderActions`.
 */
export function DesignerShell({ product, initialDesign, title, subtitle, backTo, templates = [], canUpload, onRequireAuth, uploadKind = 'image', specs, renderActions, renderMobileActions, onStateChange, previewRow }) {
  const state = useDesignerState(initialDesign);
  const { design, selected, selectedId, actions } = state;
  const toast = useToast();
  const textRef = useRef(null);
  const fileRef = useRef(null);
  const [zoom, setZoom] = useState(1);
  const [proofMode, setProofMode] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [templateOpen, setTemplateOpen] = useState(false);
  const [sheetOpen, setSheetOpen] = useState(false);

  const area = useMemo(() => safeArea(design, product.print.safeMarginMm), [design, product.print.safeMarginMm]);
  const row = useMemo(() => previewRow ?? sampleRow(design.elements), [previewRow, design.elements]);

  useEffect(() => onStateChange?.(state), [state, onStateChange]);

  const add = useCallback(
    (type, extra) => {
      actions.add(createElement(type, area, extra));
      setProofMode(false);
    },
    [actions, area],
  );

  const duplicate = useCallback(() => selected && state.duplicate(selected, area, newId), [selected, state, area]);

  // Keyboard shortcuts — ignored while typing in a field.
  useEffect(() => {
    const onKey = (e) => {
      if (isTyping(e.target)) return;
      const mod = e.ctrlKey || e.metaKey;
      if (mod && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        if (e.shiftKey) actions.redo();
        else actions.undo();
      } else if (mod && e.key.toLowerCase() === 'y') {
        e.preventDefault();
        actions.redo();
      } else if (mod && e.key.toLowerCase() === 'd' && selected) {
        e.preventDefault();
        duplicate();
      } else if ((e.key === 'Delete' || e.key === 'Backspace') && selected && !selected.locked) {
        e.preventDefault();
        actions.remove(selected.id);
      } else if (e.key === 'Escape') {
        actions.select(null);
      } else if (selected && !selected.locked && e.key.startsWith('Arrow')) {
        e.preventDefault();
        const step = e.shiftKey ? 5 : 0.5;
        const dx = e.key === 'ArrowLeft' ? -step : e.key === 'ArrowRight' ? step : 0;
        const dy = e.key === 'ArrowUp' ? -step : e.key === 'ArrowDown' ? step : 0;
        actions.patch(selected.id, { x: selected.x + dx, y: selected.y + dy }, { coalesceKey: `${selected.id}:nudge` });
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [actions, selected, duplicate]);

  // Keep nudged / typed positions inside the print area too.
  useEffect(() => {
    if (!selected) return;
    const b = { minX: selected.x, minY: selected.y, maxX: selected.x + selected.width, maxY: selected.y + selected.height };
    const outside = !selected.rotation && (b.minX < area.x - 0.01 || b.minY < area.y - 0.01 || b.maxX > area.x + area.width + 0.01 || b.maxY > area.y + area.height + 0.01);
    if (outside) {
      const x = Math.min(Math.max(selected.x, area.x), area.x + area.width - Math.min(selected.width, area.width));
      const y = Math.min(Math.max(selected.y, area.y), area.y + area.height - Math.min(selected.height, area.height));
      actions.patch(selected.id, { x, y, width: Math.min(selected.width, area.width), height: Math.min(selected.height, area.height) }, { transient: true });
    }
  }, [selected, area, actions]);

  const onImage = async (file) => {
    if (!canUpload) return onRequireAuth?.();
    setUploading(true);
    try {
      const asset = await assetApi.upload(file, uploadKind);
      add('image', { assetId: asset._id, aspect: asset.widthPx && asset.heightPx ? asset.widthPx / asset.heightPx : 1 });
      toast.success('Image added', 'Drag it into place — it stays inside the print area.');
    } catch (err) {
      toast.error('Upload failed', err.message);
    } finally {
      setUploading(false);
    }
  };

  const applyTemplate = (template) => {
    actions.replace({ ...design, background: template.background, elements: instantiateTemplate(template, { widthMm: design.widthMm, heightMm: design.heightMm, safeMarginMm: product.print.safeMarginMm }) });
    setTemplateOpen(false);
    toast.info(`Template “${template.name}” applied`, 'Undo with Ctrl+Z if you want your previous layout back.');
  };

  const variables = extractVariables(design.elements);
  const panel = selected ? (
    <PropertiesPanel
      ref={textRef}
      element={selected}
      actions={actions}
      onDuplicate={duplicate}
      row={row}
      variableHint={product.supportsVariableData ? 'Use {{column}} to merge data from a CSV, e.g. {{name}}' : undefined}
    />
  ) : (
    <DocumentPanel design={design} print={product.print} specs={specs} actions={actions} selectedId={selectedId} row={row} />
  );

  const tools = (
    <>
      <ToolButton icon={Type} label="Add text" caption="Text" onClick={() => add('text')} />
      <ToolButton icon={ImagePlus} label={canUpload ? 'Upload logo or image' : 'Sign in to upload images'} caption="Image" onClick={() => (canUpload ? fileRef.current?.click() : onRequireAuth?.())} busy={uploading} />
      <ToolButton icon={Square} label="Add rectangle" caption="Box" onClick={() => add('shape', { shape: 'rect' })} />
      <ToolButton icon={Circle} label="Add ellipse" caption="Ellipse" onClick={() => add('shape', { shape: 'ellipse' })} />
      {templates.length > 0 && <ToolButton icon={LayoutTemplate} label="Templates" caption="Layouts" onClick={() => setTemplateOpen(true)} />}
    </>
  );

  const actionArgs = { design, dirty: state.dirty, markSaved: actions.markSaved, variables };

  return (
    <div className="flex h-dvh flex-col bg-paper">
      <header className="flex h-14 shrink-0 items-center justify-between gap-3 border-b border-line bg-surface px-3 sm:px-4">
        <div className="flex min-w-0 items-center gap-2">
          <Button as={Link} to={backTo} variant="ghost" size="icon-sm" aria-label="Back">
            <ArrowLeft className="h-4 w-4" />
          </Button>
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold">{title}</p>
            {subtitle && <p className="num truncate font-mono text-2xs text-muted">{subtitle}</p>}
          </div>
        </div>
        <div className="hidden items-center gap-1 md:flex">
          <Tooltip content="Undo (Ctrl+Z)">
            <Button variant="ghost" size="icon-sm" onClick={actions.undo} disabled={!state.canUndo} aria-label="Undo">
              <Undo2 className="h-4 w-4" />
            </Button>
          </Tooltip>
          <Tooltip content="Redo (Ctrl+Shift+Z)">
            <Button variant="ghost" size="icon-sm" onClick={actions.redo} disabled={!state.canRedo} aria-label="Redo">
              <Redo2 className="h-4 w-4" />
            </Button>
          </Tooltip>
          <span className="mx-2 h-5 w-px bg-line" />
          <SegmentedControl
            size="sm"
            label="View mode"
            value={proofMode ? 'proof' : 'edit'}
            onChange={(v) => {
              setProofMode(v === 'proof');
              actions.select(null);
            }}
            options={[
              { value: 'edit', label: 'Edit', icon: Pencil },
              { value: 'proof', label: 'Proof', icon: Eye },
            ]}
          />
        </div>
        <div className="flex items-center gap-2">
          <div className={cn('items-center gap-2', renderMobileActions ? 'hidden sm:flex' : 'flex')}>{renderActions(actionArgs)}</div>
          <Button variant="ghost" size="icon-sm" className="lg:hidden" onClick={() => setSheetOpen(true)} aria-label="Open properties panel">
            <PanelRight className="h-4 w-4" />
          </Button>
        </div>
      </header>

      <div className="flex min-h-0 flex-1">
        <nav aria-label="Tools" className="hidden w-16 shrink-0 flex-col items-center gap-1 border-r border-line bg-surface py-3 md:flex">
          {tools}
        </nav>

        <div className="relative min-w-0 flex-1">
          <DesignerCanvas
            design={design}
            print={product.print}
            selectedId={selectedId}
            actions={actions}
            proofMode={proofMode}
            zoom={zoom}
            row={row}
            onEditText={() => {
              setSheetOpen(true);
              setTimeout(() => textRef.current?.focus(), 50);
            }}
          />
          <div className="pointer-events-none absolute inset-x-0 bottom-3 flex flex-wrap items-end justify-between gap-2 px-3 md:bottom-4 md:px-4">
            <div className="pointer-events-auto flex items-center gap-3 rounded-md border border-line bg-surface/95 px-3 py-1.5 text-2xs text-muted shadow-card backdrop-blur">
              {proofMode ? (
                <span className="font-medium text-ink">Proof preview — trimmed exactly as it will print</span>
              ) : (
                <>
                  <span className="flex items-center gap-1.5"><span className="h-px w-4 bg-ink" /> Trim</span>
                  <span className="flex items-center gap-1.5"><span className="h-px w-4 border-t border-dashed border-accent" /> Safe area</span>
                  <span className="hidden items-center gap-1.5 sm:flex"><span className="h-2.5 w-4 bg-[repeating-linear-gradient(45deg,rgb(22_24_26/0.15)_0_2px,transparent_2px_4px)]" /> Bleed</span>
                </>
              )}
            </div>
            <div className="pointer-events-auto flex items-center rounded-md border border-line bg-surface/95 shadow-card backdrop-blur">
              <Button variant="ghost" size="icon-sm" onClick={() => setZoom(ZOOMS[Math.max(0, ZOOMS.indexOf(zoom) - 1)])} disabled={zoom === ZOOMS[0]} aria-label="Zoom out">
                <Minus className="h-3.5 w-3.5" />
              </Button>
              <button type="button" onClick={() => setZoom(1)} className="num h-11 w-14 text-center font-mono text-2xs text-ink-2 dense:h-8 dense:w-12" aria-label="Fit to screen">
                {Math.round(zoom * 100)}%
              </button>
              <Button variant="ghost" size="icon-sm" onClick={() => setZoom(ZOOMS[Math.min(ZOOMS.length - 1, ZOOMS.indexOf(zoom) + 1)])} disabled={zoom === ZOOMS[ZOOMS.length - 1]} aria-label="Zoom in">
                <Plus className="h-3.5 w-3.5" />
              </Button>
            </div>
          </div>
        </div>

        <aside className="hidden w-80 shrink-0 overflow-y-auto border-l border-line bg-surface lg:block" aria-label="Properties">
          {panel}
        </aside>
      </div>

      {/* Phones: when a page has more actions than the header can hold, they sit in a bar above the tools. */}
      {renderMobileActions && <div className="flex shrink-0 items-center gap-2 border-t border-line bg-paper px-3 py-2 sm:hidden">{renderMobileActions(actionArgs)}</div>}

      {/* Mobile toolbar */}
      <nav aria-label="Tools" className="flex shrink-0 items-center border-t border-line bg-surface px-1 pt-1 pb-[max(0.25rem,env(safe-area-inset-bottom))] md:hidden">
        {tools}
        <ToolButton icon={Undo2} label="Undo" caption="Undo" onClick={actions.undo} disabled={!state.canUndo} />
        <ToolButton icon={Redo2} label="Redo" caption="Redo" onClick={actions.redo} disabled={!state.canRedo} />
        <ToolButton icon={Eye} label={proofMode ? 'Back to editing' : 'Proof preview'} caption={proofMode ? 'Edit' : 'Proof'} onClick={() => setProofMode((p) => !p)} />
      </nav>

      {sheetOpen && (
        <div className="fixed inset-0 z-40 lg:hidden">
          <div className="absolute inset-0 animate-fade-in bg-ink/40" onClick={() => setSheetOpen(false)} aria-hidden />
          <aside className="absolute inset-x-0 bottom-0 max-h-[75vh] animate-rise overflow-y-auto rounded-t-lg bg-surface shadow-pop sm:inset-y-0 sm:right-0 sm:left-auto sm:max-h-none sm:w-96 sm:rounded-none" aria-label="Properties">
            <div className="sticky top-0 z-10 flex items-center justify-between border-b border-line bg-surface px-4 py-2">
              <p className="text-sm font-medium">{selected ? 'Edit element' : 'Document'}</p>
              <Button variant="ghost" size="icon-sm" onClick={() => setSheetOpen(false)} aria-label="Close panel">
                <X className="h-4 w-4" />
              </Button>
            </div>
            {panel}
          </aside>
        </div>
      )}

      <input ref={fileRef} type="file" accept="image/png,image/jpeg,image/svg+xml,image/webp" className="sr-only" onChange={(e) => e.target.files?.[0] && onImage(e.target.files[0]).finally(() => (e.target.value = ''))} />

      <Modal open={templateOpen} onClose={() => setTemplateOpen(false)} title="Start from a template" description="Templates scale to your chosen size. Applying one replaces the current layout." size="lg">
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          {templates.map((t) => (
            <button key={t._id} type="button" onClick={() => applyTemplate(t)} className={cn('group rounded-lg border border-line bg-sunken/60 p-3 text-left transition-colors hover:border-ink/40')}>
              <div className="grid aspect-[4/3] place-items-center">
                <TemplatePreview product={product} template={t} className="max-h-full max-w-full" />
              </div>
              <p className="mt-2 text-[13px] font-medium">{t.name}</p>
              <p className="text-xs text-muted">{t.group}</p>
            </button>
          ))}
        </div>
      </Modal>
    </div>
  );
}
