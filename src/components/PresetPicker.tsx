import { PRESETS } from '../config/presets';

interface Props {
  activePrompt: string;
  onPick: (prompt: string) => void;
}

export function PresetPicker({ activePrompt, onPick }: Props) {
  return (
    <div className="chips">
      <span className="chips-label">Presets:</span>
      {PRESETS.map((p) => (
        <button
          key={p.name}
          type="button"
          className={'chip' + (p.prompt === activePrompt ? ' chip-active' : '')}
          onClick={() => onPick(p.prompt)}
        >
          {p.name}
        </button>
      ))}
    </div>
  );
}
