"""Conexión a la base de datos."""
from sqlalchemy import create_engine, inspect, text
from sqlalchemy.orm import DeclarativeBase, sessionmaker
from nucleo.config import DATABASE_URL

engine = create_engine(DATABASE_URL, pool_pre_ping=True)

Session = sessionmaker(engine)

class Base(DeclarativeBase):
    pass

def actualizar_tablas():
    """create_all no agrega columnas a tablas que ya existen: se agregan aquí."""
    nuevas = {"users": {"nombre": "VARCHAR", "escala": "INTEGER", "funciones": "VARCHAR", "tutoriales": "VARCHAR", "codigo_hash": "VARCHAR"},
              "materias": {"semestre_id": "INTEGER", "color": "VARCHAR", "meta": "FLOAT", "tope": "FLOAT", "piso": "FLOAT", "redondeo": "INTEGER", "asistencia": "FLOAT", "asistencia_min": "FLOAT", "mejora": "FLOAT", "recup_max": "FLOAT", "auto_min": "FLOAT"},
              "categorias": {"padre_id": "INTEGER", "quitar": "INTEGER", "mejores": "INTEGER", "minimo": "FLOAT", "tiempo": "VARCHAR", "opcional": "BOOLEAN"},
              "tareas": {"entregada": "BOOLEAN", "tarde": "BOOLEAN", "enlace": "VARCHAR",
                         "ignorada": "BOOLEAN",
                         "extra_puntos": "FLOAT", "extra_tarea_id": "INTEGER", "extra_categoria_id": "INTEGER", "estado": "VARCHAR", "peso": "FLOAT", "minimo": "FLOAT", "recuperacion": "FLOAT", "sustituye": "BOOLEAN"}}
    for tabla, columnas in nuevas.items():
        ya = [c["name"] for c in inspect(engine).get_columns(tabla)]
        with engine.begin() as con:
            for nombre, tipo in columnas.items():
                if nombre not in ya:
                    con.execute(text(f"ALTER TABLE {tabla} ADD COLUMN {nombre} {tipo}"))

def get_db():
    with Session() as db:
        yield db
