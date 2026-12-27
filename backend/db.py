from sqlalchemy import create_engine
from sqlalchemy.orm import DeclarativeBase, Mapped, mapped_column, sessionmaker
from config import DATABASE_URL

engine = create_engine(DATABASE_URL, pool_pre_ping=True)
Session = sessionmaker(engine)

class Base(DeclarativeBase):
    pass

class User(Base):
    __tablename__ = "users"
    id: Mapped[int] = mapped_column(primary_key=True)
    email: Mapped[str] = mapped_column(unique=True)
    password_hash: Mapped[str]
    google_token: Mapped[str | None]  # cifrado

class GoogleCuenta(Base):
    __tablename__ = "google_cuentas"
    user_id: Mapped[int] = mapped_column(primary_key=True)
    email: Mapped[str]

# Agrega aquí tus tablas (Materia, Actividad...) con user_id

def get_db():
    with Session() as db:
        yield db
