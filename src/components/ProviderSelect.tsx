import type { ProviderInfo } from '../../shared/types';

interface Props {
  providers: ProviderInfo[];
  value: string;
  onChange: (v: string) => void;
}

export function ProviderSelect({ providers, value, onChange }: Props) {
  return (
    <div className="field field-inline">
      <label htmlFor="provider">AI</label>
      <select id="provider" value={value} onChange={(e) => onChange(e.target.value)}>
        {providers.map((p) => (
          <option key={p.id} value={p.id} disabled={!p.available}>
            {p.label}
            {p.available ? '' : ' — no API key'}
          </option>
        ))}
      </select>
    </div>
  );
}
