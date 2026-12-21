"use client";
import dynamic from "next/dynamic";
import type { SortColumn, SortItem } from "./ColourSort";

const ColourSort = dynamic(() => import("./ColourSort"), { ssr: false, loading: () => <div className="h-[260vh]" /> });

export default function ColourSortClient(props: { items: SortItem[]; columns: SortColumn[] }) {
  return props.items.length && props.columns.length ? <ColourSort {...props} /> : null;
}
