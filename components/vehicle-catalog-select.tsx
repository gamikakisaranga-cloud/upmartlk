'use client';

import { useState } from 'react';
import { ChevronDown } from 'lucide-react';

const customOptionValue = '__enter_custom_vehicle_value__';

export function VehicleCatalogSelect({
  value,
  options,
  placeholder,
  customPlaceholder,
  onChange,
}: {
  value: string;
  options: string[];
  placeholder: string;
  customPlaceholder: string;
  onChange: (value: string) => void;
}) {
  const [enterCustom, setEnterCustom] = useState(false);
  const hasCustomValue = value !== '' && !options.includes(value);
  const isCustom = enterCustom || hasCustomValue;

  return <div className="space-y-2">
    <div className="relative">
      <select
        className="input-base appearance-none pr-10"
        value={isCustom ? customOptionValue : value}
        onChange={(event) => {
          const nextValue = event.target.value;
          setEnterCustom(nextValue === customOptionValue);
          onChange(nextValue === customOptionValue ? '' : nextValue);
        }}
      >
        <option value="">{placeholder}</option>
        {options.map((option) => <option key={option} value={option}>{option}</option>)}
        <option value={customOptionValue}>Other / enter manually</option>
      </select>
      <ChevronDown size={17} className="pointer-events-none absolute right-3 top-4 text-slate-400" />
    </div>
    {isCustom && <input
      className="input-base"
      type="text"
      value={value}
      onChange={(event) => onChange(event.target.value)}
      placeholder={customPlaceholder}
    />}
  </div>;
}
