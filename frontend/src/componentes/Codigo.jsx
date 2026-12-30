// Muestra el código de recuperación una sola vez
import { confirmar } from "../dialogos";
import { useState } from "react";

export default function Codigo({ codigo, cerrar }) {
  const [copiado, setCopiado] = useState(false);
  return (
    <div className="tutorial codigo" role="dialog" aria-modal="true" aria-label="Código de recuperación">
      <div>
        <h3>Guarda tu código de recuperación</h3>
        <p className="clave">{codigo}</p>
        <p className="pista fija">Es la única forma de entrar si olvidas tu contraseña. No se vuelve a mostrar.</p>
        <button className="suave" onClick={() => navigator.clipboard?.writeText(codigo).then(() => setCopiado(true))}>{copiado ? "Copiado" : "Copiar"}</button>
        <button onClick={async () => (await confirmar("¿Ya guardaste tu código? No se volverá a mostrar.")) && cerrar()}>Ya lo guardé</button>
      </div>
    </div>
  );
}
