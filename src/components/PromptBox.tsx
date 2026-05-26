interface Props {
  value: string;
  onChange: (v: string) => void;
}

export function PromptBox({ value, onChange }: Props) {
  return (
    <div className="field">
      <label htmlFor="prompt">
        Prompt <span className="hint">what should the AI pull out of the threads?</span>
      </label>
      <textarea
        id="prompt"
        rows={6}
        placeholder="e.g. Find the most common pain points people describe…"
        value={value}
        onChange={(e) => onChange(e.target.value)}
      />
    </div>
  );
}
