/** Only visible on paper / PDF: brands the download. */
export default function PrintHeader({ title, subtitle }: { title: string; subtitle?: string }) {
  return (
    <div className="print-only mb-6 hidden border-b-2 border-ink pb-3">
      <p className="display text-2xl">Trendrail</p>
      <p className="text-sm">{title}{subtitle ? ` · ${subtitle}` : ""} · downloaded {new Date().toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })}</p>
    </div>
  );
}
