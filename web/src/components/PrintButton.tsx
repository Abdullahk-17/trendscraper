"use client";
export default function PrintButton() {
  return (
    <button onClick={() => window.print()} className="lift rounded-full bg-ink px-6 py-2.5 font-semibold text-paper">
      Print or save as PDF
    </button>
  );
}
