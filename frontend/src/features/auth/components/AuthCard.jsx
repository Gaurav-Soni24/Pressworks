/** Shared frame for sign-in and registration: form on the left, proof-of-process on the right. */
export function AuthCard({ title, description, children, footer }) {
  return (
    <div className="container-page grid min-h-[calc(100dvh-4rem)] items-center gap-12 py-12 lg:grid-cols-[minmax(0,26rem)_1fr]">
      <div className="w-full max-w-md animate-rise">
        <h1 className="text-[28px] font-semibold tracking-tight">{title}</h1>
        {description && <p className="mt-2 text-sm text-muted">{description}</p>}
        <div className="mt-8">{children}</div>
        {footer && <div className="mt-6 border-t border-line pt-5 text-sm text-muted">{footer}</div>}
      </div>

      <aside className="relative hidden overflow-hidden rounded-xl bg-ink p-10 text-paper lg:block" aria-hidden>
        <div className="absolute inset-0 opacity-[0.07]" style={{ backgroundImage: 'radial-gradient(#f4f1ea 1px, transparent 1px)', backgroundSize: '14px 14px' }} />
        <div className="relative">
          <p className="eyebrow text-paper/60">How every order runs</p>
          <ol className="mt-8 space-y-6">
            {[
              ['Configure', 'Size, material and quantity — priced instantly, VAT included.'],
              ['Design or upload', 'Work inside the real print area, or send your own PDF, SVG, AI or PNG.'],
              ['Approve the proof', 'Nothing is printed until you sign off a versioned proof.'],
              ['We produce', 'Print-ready files are generated and your job joins the production line.'],
            ].map(([title, body], i) => (
              <li key={title} className="flex gap-4">
                <span className="num grid h-8 w-8 shrink-0 place-items-center rounded-md border border-paper/20 font-mono text-xs text-accent">0{i + 1}</span>
                <span>
                  <span className="block font-display font-semibold">{title}</span>
                  <span className="mt-0.5 block text-sm text-paper/65">{body}</span>
                </span>
              </li>
            ))}
          </ol>
        </div>
      </aside>
    </div>
  );
}
