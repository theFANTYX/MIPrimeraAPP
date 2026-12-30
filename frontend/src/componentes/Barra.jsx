// Número con barra deslizante: 0 a la izquierda, el tope a la derecha
import { useRef, useState } from "react";

export default function Barra({ value = null, max = 100, step = 1, name, label, fijo, required, onChange, onCommit }) {
  const [v, setV] = useState(value ?? "");
  const guardado = useRef(value ?? "");
  const actual = useRef(v);
  const poner = (x) => { actual.current = x; setV(x); onChange?.(x === "" ? null : x); };
  const fijar = () => { const x = actual.current; if (x !== guardado.current) { guardado.current = x; onCommit?.(x === "" ? null : x); } };
  const boton = (x) => <button type="button" className="suave" disabled={fijo} onClick={() => { poner(x); fijar(); }}>{x}</button>;
  return (
    <div className="barra-num">
      <div><span>{label}</span><input type="number" name={name} min="0" step="any" value={v} placeholder="–" disabled={fijo} required={required} aria-label={label || name}
        onChange={(e) => poner(e.target.value === "" ? "" : Number(e.target.value))} onBlur={fijar} /></div>
      <div className="rango">
        {boton(0)}
        <input type="range" min="0" max={max} step={step} value={v === "" ? 0 : v} disabled={fijo} aria-label={label || name}
          onChange={(e) => poner(Number(e.target.value))} onPointerUp={fijar} onKeyUp={fijar} />
        {boton(max)}
      </div>
    </div>
  );
}
