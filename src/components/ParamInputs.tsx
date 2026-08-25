"use client";

import { useSetParam } from "@/components/FilterBar";
import { inputClass, inputStyle } from "@/components/FilterBar";

export function MonthParamInput({ paramKey = "mes", defaultValue }: { paramKey?: string; defaultValue: string }) {
  const setParam = useSetParam();
  return (
    <input
      type="month"
      defaultValue={defaultValue}
      className={inputClass}
      style={inputStyle}
      onChange={(e) => setParam(paramKey, e.target.value)}
    />
  );
}

export function SelectParamInput({
  paramKey,
  defaultValue,
  options,
  allLabel = "Todos",
}: {
  paramKey: string;
  defaultValue: string;
  options: { value: string; label: string }[];
  allLabel?: string;
}) {
  const setParam = useSetParam();
  return (
    <select
      defaultValue={defaultValue}
      className={inputClass}
      style={inputStyle}
      onChange={(e) => setParam(paramKey, e.target.value)}
    >
      <option value="">{allLabel}</option>
      {options.map((o) => (
        <option key={o.value} value={o.value}>
          {o.label}
        </option>
      ))}
    </select>
  );
}
