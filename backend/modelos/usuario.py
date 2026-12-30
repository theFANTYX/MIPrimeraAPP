"""Tablas de usuarios y su cuenta de Google."""
from sqlalchemy.orm import Mapped, mapped_column
from nucleo.db import Base

class User(Base):
    __tablename__ = "users"
    id: Mapped[int] = mapped_column(primary_key=True)
    email: Mapped[str] = mapped_column(unique=True)
    password_hash: Mapped[str]
    nombre: Mapped[str | None]  # como quiere que le digan (se puede repetir)
    escala: Mapped[int | None]  # promedios sobre 10 o 100
    funciones: Mapped[str | None]  # JSON: funciones extra activas
    tutoriales: Mapped[str | None]  # JSON: tutoriales ya vistos
    codigo_hash: Mapped[str | None]  # código de recuperación
    google_token: Mapped[str | None]  # cifrado

class CalendarioApp(Base):
    __tablename__ = "calendarios"
    user_id: Mapped[int] = mapped_column(primary_key=True)
    calendar_id: Mapped[str]

class GoogleCuenta(Base):
    __tablename__ = "google_cuentas"
    user_id: Mapped[int] = mapped_column(primary_key=True)
    email: Mapped[str]
