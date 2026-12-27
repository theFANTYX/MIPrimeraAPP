// Opciones de un <select> de categorías

export default function Cats({ cats }) {
  return <>
  <option value="">Sin categoría</option>
  {cats.map((c) => <option key={c.id} value={c.id}>{c.nombre}</option>)}
</>;
}
