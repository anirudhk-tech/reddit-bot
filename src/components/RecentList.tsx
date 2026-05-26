interface Props {
  recent: string[];
  onPick: (v: string) => void;
}

export function RecentList({ recent, onPick }: Props) {
  if (recent.length === 0) return null;
  return (
    <div className="chips">
      <span className="chips-label">Recent:</span>
      {recent.map((r) => (
        <button key={r} type="button" className="chip" onClick={() => onPick(r)} title={r}>
          {r}
        </button>
      ))}
    </div>
  );
}
