// Opciones de un <select> de categorías
import { arbol } from "../util";

export default function Cats({ cats }) {
  return <>
  <option value="">Sin categoría</option>
  {arbol(cats).map((c) => <option key={c.id} value={c.id}>{c.etiqueta}</option>)}
</>;
}
