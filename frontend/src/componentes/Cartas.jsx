// Preguntas una por una: desliza (izquierda, derecha, arriba) o usa los botones.
// Las respuestas se guardan juntas al terminar o al tocar "Guardar y cerrar".
import { useRef, useState } from "react";

export default function Cartas({ items, render, acciones, alTerminar, cancelar, sinGuardar }) {
  const [i, setI] = useState(0);
  const [mov, setMov] = useState([0, 0]);
  const inicio = useRef(null);
  const hechas = useRef([]);
  const item = items[i];
  if (!item) return null;

  const respuestas = () => hechas.current.filter((x) => x !== undefined);
  // avanza a la siguiente carta, guardando la respuesta si la hay
  const elegir = (valor) => {
    hechas.current[i] = valor; // una respuesta por carta: se puede regresar y cambiarla
    if (i + 1 >= items.length) alTerminar(respuestas());
    else setI(i + 1);
  };
  const responder = (lado) => {
    const a = acciones?.[lado];
    if (!a || (a.puede && !a.puede(item))) return;
    elegir(a.hacer?.(item)); // a.hacer devuelve la tarea por guardar
  };
  const soltar = () => {
    const [x, y] = mov;
    inicio.current = null;
    setMov([0, 0]);
    if (y < -90 && -y > Math.abs(x)) responder("arriba");
    else if (x > 90) responder("der");
    else if (x < -90) responder("izq");
  };

  return (
    <div className="mazo">
      <p>{i + 1} de {items.length}</p>
      <div key={i} className="carta" style={{ transform: `translate(${mov[0]}px, ${mov[1]}px) rotate(${mov[0] / 25}deg)` }}
        onPointerDown={(e) => {
          if (!acciones || e.target.closest("select,input,button,a")) return;
          e.currentTarget.setPointerCapture(e.pointerId);
          inicio.current = [e.clientX, e.clientY];
        }}
        onPointerMove={(e) => inicio.current && setMov([e.clientX - inicio.current[0], e.clientY - inicio.current[1]])}
        onPointerUp={soltar} onPointerCancel={() => { inicio.current = null; setMov([0, 0]); }}>
        {render(item, elegir)}
      </div>
      {acciones && <div className="fila">
        <button className="suave" onClick={() => responder("izq")}>← {acciones.izq.texto}</button>
        <button className="suave" onClick={() => responder("arriba")}>↑ {acciones.arriba.texto}</button>
        <button onClick={() => responder("der")}>{acciones.der.texto} →</button>
      </div>}
      {i > 0 && <button className="suave" onClick={() => setI(i - 1)}>‹ Anterior</button>}
      {!sinGuardar && <button className="suave" onClick={() => (respuestas().length ? alTerminar(respuestas()) : cancelar())}>Guardar y cerrar</button>}
    </div>
  );
}
