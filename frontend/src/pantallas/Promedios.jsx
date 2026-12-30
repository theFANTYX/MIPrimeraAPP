// Promedio general del semestre y qué materia lo afecta más
import Esperado from "../componentes/Esperado";
import Resultado, { Barras, diez } from "./Resultado";

export default function Promedios({ nombre, materias, hacer, volver }) {
  const media = (k) => {
    const v = materias.map((m) => m.promedios[k]).filter((n) => n !== null);
    return v.length ? diez(v.reduce((a, b) => a + b, 0) / v.length) : null;
  };
  const orden = materias.filter((m) => m.promedios.real !== null).sort((a, b) => a.promedios.real - b.promedios.real);
  return (
    <Resultado titulo={`Promedio general de ${nombre}`} real={media("real")} esperado={media("esperado")} maximo={media("maximo")} volver={volver}>
      {orden.length > 1 && <p><b>{orden[0].nombre}</b> es la que más baja tu promedio.</p>}
      <Esperado materias={materias} hacer={hacer} />
      <Barras titulo="Tus materias, de la más baja a la más alta" filas={orden.map((m) => ({ id: m.id, nombre: m.nombre, nota: diez(m.promedios.real), texto: diez(m.promedios.real), ancho: m.promedios.real }))} />
    </Resultado>
  );
}
