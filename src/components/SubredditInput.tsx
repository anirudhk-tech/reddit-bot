interface Props {
  value: string;
  onChange: (v: string) => void;
}

// We intentionally keep the r/ visible and never strip/normalize in the UI —
// clarity over cleverness. The server normalizes when building Reddit URLs.
export function SubredditInput({ value, onChange }: Props) {
  return (
    <div className="field">
      <label htmlFor="subs">
        Subreddits <span className="hint">comma-separated, keep the r/</span>
      </label>
      <input
        id="subs"
        type="text"
        placeholder="r/startups, r/SaaS, r/Entrepreneur"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        autoComplete="off"
        spellCheck={false}
      />
    </div>
  );
}
