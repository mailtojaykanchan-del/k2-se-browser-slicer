import { Check, Eraser, LoaderCircle, X } from "lucide-react";
import type { CutBox } from "../scene/portionTypes";

interface PortionPanelProps {
  box: CutBox;
  busy: boolean;
  error: string | null;
  onChange: (box: CutBox) => void;
  onApply: () => void;
  onCancel: () => void;
}

export function PortionPanel({ box, busy, error, onChange, onApply, onCancel }: PortionPanelProps) {
  return (
    <section className="portionPanel" aria-label="Delete portion controls">
      <div className="portionHeading">
        <strong><Eraser size={18} />Delete portion</strong>
        <span className="portionKey"><i />Cutting box</span>
      </div>
      <fieldset disabled={busy} className="portionFields">
        {(["size", "center"] as const).flatMap(group => (["x", "y", "z"] as const).map((axis, index) => {
          const label = group === "size" ? ["Width", "Depth", "Height"][index] : `Center ${axis.toUpperCase()}`;
          return (
            <label className="field" key={`${group}-${axis}`}>
              <span>{label}</span>
              <div className="numberShell">
                <input type="number" aria-label={`Cut ${label.toLowerCase()}`} step={1}
                  min={group === "size" ? 0.1 : undefined} max={group === "size" ? 2000 : undefined}
                  value={Number(box[group][axis].toFixed(3))}
                  onChange={event => onChange({ ...box, [group]: { ...box[group], [axis]: event.target.valueAsNumber } })} />
                <em>mm</em>
              </div>
            </label>
          );
        }))}
      </fieldset>
      {error && <p className="cadError" role="alert">{error}</p>}
      <div className="portionActions">
        <button type="button" className="portionCancel" onClick={onCancel}><X size={16} />Cancel</button>
        <button type="button" className="primaryButton" disabled={busy} onClick={onApply}>
          {busy ? <LoaderCircle size={16} className="spinIcon" /> : <Check size={16} />}
          {busy ? "Removing portion..." : "Apply cut"}
        </button>
      </div>
    </section>
  );
}
