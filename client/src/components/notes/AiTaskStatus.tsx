import { LoaderCircle } from "lucide-react";

export default function AiTaskStatus({ label, detail }: { label: string; detail?: string }) {
  return (
    <div role="status" className="flex shrink-0 items-start gap-3 rounded-xl border border-[var(--animal-border)] bg-[var(--animal-primary-bg)] px-3 py-2.5 text-sm">
      <LoaderCircle aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0 animate-spin motion-reduce:animate-none" />
      <div>
        <p className="font-semibold">{label}</p>
        {detail && <p className="text-xs text-[var(--animal-text-body)]">{detail}</p>}
      </div>
    </div>
  );
}
