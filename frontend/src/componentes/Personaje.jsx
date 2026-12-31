// Rumbo (guía) y Ritmo (solo en ayudas y tutoriales). Se usan poco, para que no saturen.
export default function Personaje({ n, tam = 120 }) {
  return <img className="personaje" src={`/marca/${n}.svg`} width={tam} alt="" />;
}
