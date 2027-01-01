export function SiteFooter({ required, footer }: { required: string | null; footer: string | null }) {
  return (
    <footer className="mt-16 border-t border-slate-200 bg-white">
      <div className="mx-auto flex max-w-5xl flex-col gap-2 px-6 py-8 text-sm text-slate-600">
        {footer ? <p>{footer}</p> : null}
        {required ? <p className="text-xs text-slate-500">{required}</p> : null}
        <p className="text-xs text-slate-400">Powered by District Sports</p>
      </div>
    </footer>
  );
}
