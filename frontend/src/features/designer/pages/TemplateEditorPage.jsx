import { instantiateTemplate } from '@pressworks/shared';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Save } from 'lucide-react';
import { useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Alert, Button, Checkbox, ErrorState, Field, Input, Modal, PageSpinner, useToast } from '@/components/ui';
import { keys } from '@/lib/queryClient';
import { adminApi } from '@/services';
import { DesignerShell } from '../components/DesignerShell';
import { toTemplateElements } from '../lib/geometry';

/**
 * Template authoring for administrators — the same editor customers use, so
 * templates are built with exactly the constraints and fitting rules they get.
 * Geometry is saved as fractions of the safe area to fit any custom size.
 */
export default function TemplateEditorPage() {
  const { productId, templateId } = useParams();
  const query = useQuery({ queryKey: keys.admin.product(productId), queryFn: () => adminApi.product(productId) });
  if (query.isLoading) return <PageSpinner />;
  if (query.error) return <ErrorState error={query.error} onRetry={query.refetch} />;

  const { product, templates } = query.data;
  const existing = templates.find((t) => t._id === templateId);
  if (templateId !== 'new' && !existing) return <ErrorState title="Template not found" error={{ message: 'It may have been deleted.' }} />;
  return <TemplateWorkspace product={product} template={existing ?? null} />;
}

function TemplateWorkspace({ product, template }) {
  const navigate = useNavigate();
  const toast = useToast();
  const queryClient = useQueryClient();
  const [meta, setMeta] = useState({
    name: template?.name ?? 'New template',
    group: template?.group ?? 'General',
    isDefault: template?.isDefault ?? false,
    isActive: template?.isActive ?? true,
  });
  const [pending, setPending] = useState(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);

  const size = { widthMm: product.sizing.defaultWidthMm, heightMm: product.sizing.defaultHeightMm };
  const initialDesign = useMemo(
    () => ({
      ...size,
      background: template?.background ?? '#ffffff',
      elements: template ? instantiateTemplate(template, { ...size, safeMarginMm: product.print.safeMarginMm }) : [],
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  );

  const save = async () => {
    setSaving(true);
    setError(null);
    const body = {
      product: product._id,
      ...meta,
      background: pending.background,
      elements: toTemplateElements(pending.elements, pending, product.print.safeMarginMm),
    };
    try {
      if (template) await adminApi.updateTemplate(template._id, body);
      else await adminApi.createTemplate(body);
      queryClient.invalidateQueries({ queryKey: keys.admin.product(product._id) });
      queryClient.invalidateQueries({ queryKey: keys.product(product.slug) });
      toast.success('Template saved', `${meta.name} is live in the designer.`);
      navigate(`/admin/products/${product._id}`);
    } catch (err) {
      setError(err.errors?.[0]?.message ?? err.message);
      setSaving(false);
    }
  };

  return (
    <>
      <DesignerShell
        product={product}
        initialDesign={initialDesign}
        title={template ? `Edit template · ${template.name}` : 'New template'}
        subtitle={`${product.name} · authored at ${size.widthMm}×${size.heightMm} mm, scales to any size`}
        backTo={`/admin/products/${product._id}`}
        canUpload
        uploadKind="gallery"
        specs={[
          ['Product', product.name],
          ['Authoring size', `${size.widthMm} × ${size.heightMm} mm`],
        ]}
        renderActions={({ design }) => (
          <Button variant="primary" size="sm" icon={Save} onClick={() => setPending(design)}>
            Save template
          </Button>
        )}
      />
      <Modal
        open={Boolean(pending)}
        onClose={() => !saving && setPending(null)}
        title="Save template"
        footer={
          <>
            <Button variant="secondary" onClick={() => setPending(null)} disabled={saving}>
              Cancel
            </Button>
            <Button variant="primary" onClick={save} loading={saving} disabled={!meta.name.trim()}>
              Save template
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          {error && <Alert tone="danger" title="Could not save">{error}</Alert>}
          <Field label="Template name" required>
            {(props) => <Input {...props} value={meta.name} maxLength={80} onChange={(e) => setMeta({ ...meta, name: e.target.value })} />}
          </Field>
          <Field label="Group" hint="Groups organise templates in the picker, e.g. Running, Awards.">
            {(props) => <Input {...props} value={meta.group} maxLength={60} onChange={(e) => setMeta({ ...meta, group: e.target.value })} />}
          </Field>
          <Checkbox label="Default template" description="Loaded first when a customer opens the designer." checked={meta.isDefault} onChange={(e) => setMeta({ ...meta, isDefault: e.target.checked })} />
          <Checkbox label="Active" description="Inactive templates are hidden from customers." checked={meta.isActive} onChange={(e) => setMeta({ ...meta, isActive: e.target.checked })} />
        </div>
      </Modal>
    </>
  );
}
