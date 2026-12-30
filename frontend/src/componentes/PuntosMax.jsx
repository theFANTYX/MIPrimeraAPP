// Puntos de una actividad: sobre 10 o 100 (otros valores son función extra)
import { useState } from "react";
import { activa } from "../util";

export default function PuntosMax({ value = 100, name, fijo, onChange }) {
  const [v, setV] = useState(value);
  const poner = (x) => { setV(x); onChange?.(x); };
  return (
    <div className="fila">
      <span>Puntos</span>
      {[10, 100].map((n) => <button key={n} type="button" disabled={fijo} aria-pressed={v === n} className={v === n ? "" : "suave"} onClick={() => poner(n)}>{n}</button>)}
      {activa("puntos") ? <input type="number" name={name} min="0" step="any" value={v} disabled={fijo} aria-label="Otro máximo" onChange={(e) => poner(Number(e.target.value))} />
        : <><input type="hidden" name={name} value={v} />{v !== 10 && v !== 100 && <b>{v}</b>}</>}
    </div>
  );
}
