"""Conexión a la base de datos."""
from sqlalchemy import create_engine
from sqlalchemy.orm import DeclarativeBase, sessionmaker
from nucleo.config import DATABASE_URL

engine = create_engine(DATABASE_URL, pool_pre_ping=True)

Session = sessionmaker(engine)

class Base(DeclarativeBase):
    pass

def get_db():
    with Session() as db:
        yield db
