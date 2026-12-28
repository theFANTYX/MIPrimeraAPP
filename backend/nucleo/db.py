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
    if "semestre_id" not in [c["name"] for c in inspect(engine).get_columns("materias")]:
        with engine.begin() as con:
            con.execute(text("ALTER TABLE materias ADD COLUMN semestre_id INTEGER"))

def get_db():
    with Session() as db:
        yield db
