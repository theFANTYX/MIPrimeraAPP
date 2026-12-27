// Piezas reutilizables

// Formulario que se limpia si se guardó bien
export default function Form({ onSend, boton, children }) {
  return (
    <form onSubmit={async (e) => {
      e.preventDefault();
      const f = e.currentTarget;
      if (await onSend(Object.fromEntries(new FormData(f)))) f.reset();
    }}>{children} <button>{boton}</button></form>
  );
}
