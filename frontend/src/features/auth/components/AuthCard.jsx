import { CropMarks, RegMark } from '@/components/shared/Editorial';
import { useWorkImages } from '@/features/catalog/hooks/useWorkImages';

/** Sign-in / sign-up frame: the form on paper, a real job on the plate beside it. */
export function AuthCard({ title, description, children, footer }) {
  const work = useWorkImages();
  const shot = work.shots[1] ?? work.shots[0];
  return (
    <div className="container-page grid min-h-[calc(100dvh-4rem)] gap-12 py-10 lg:grid-cols-12 lg:gap-8 lg:py-14">
      <div className="flex flex-col lg:col-span-5">
        <p className="border-b border-ink pb-3 font-mono text-2xs tracking-[0.14em] text-muted uppercase">
          <span className="text-ink">Account</span> — Pressworks studio
        </p>
        <div className="w-full max-w-md animate-rise pt-10 lg:my-auto lg:pt-0">
          <h1 className="text-display-2 font-semibold">
            {title}
            <span className="text-accent">.</span>
          </h1>
          {description && <p className="mt-3 text-[15px] leading-relaxed text-muted">{description}</p>}
          <div className="mt-8">{children}</div>
          {footer && <div className="mt-8 border-t border-line pt-5 text-sm text-muted">{footer}</div>}
        </div>
      </div>

      <aside className="relative hidden lg:col-span-6 lg:col-start-7 lg:block" aria-hidden>
        <CropMarks className="h-full" offset={12}>
          <div className="relative flex h-full min-h-[36rem] flex-col overflow-hidden bg-ink">
            <div className="relative min-h-0 flex-1 bg-sunken">{shot && <img src={shot.src} alt="" className="absolute inset-0 h-full w-full animate-fade-in object-cover" />}</div>
            <div className="px-8 pt-7 pb-8 text-on-ink">
              <RegMark className="h-6 w-6 text-accent" />
              <p className="mt-5 max-w-sm font-display text-3xl leading-tight font-semibold tracking-tight">Nothing prints without your sign-off.</p>
              <ol className="mt-6 grid grid-cols-4 gap-3 border-t border-on-ink/20 pt-4 font-mono text-2xs tracking-[0.1em] text-on-ink-muted uppercase">
                {['Configure', 'Design', 'Approve', 'Produce'].map((step, i) => (
                  <li key={step} className={i === 2 ? 'text-accent' : undefined}>
                    0{i + 1}
                    <br />
                    {step}
                  </li>
                ))}
              </ol>
            </div>
            {shot && <p className="absolute top-4 left-4 bg-paper px-2 py-1 font-mono text-2xs text-ink">Fig. — {shot.alt}</p>}
          </div>
        </CropMarks>
      </aside>
    </div>
  );
}
