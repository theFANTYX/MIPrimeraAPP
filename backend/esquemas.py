"""Datos que puede mandar el frontend (se validan solos)."""
from datetime import date
from typing import Literal
from pydantic import BaseModel, ConfigDict, Field

class Base(BaseModel):  # quita espacios: un nombre en blanco no es válido
    model_config = ConfigDict(str_strip_whitespace=True)

class SemestreIn(Base):
    nombre: str = Field(min_length=1)

class MateriaIn(Base):
    semestre_id: int | None = None
    meta: float | None = Field(None, ge=0, le=10)
    color: str | None = Field(None, pattern="^#[0-9a-fA-F]{6}$")
    nombre: str = Field(min_length=1)
    modo: Literal["puntos", "igual"] = "puntos"
    asistencia: float | None = Field(None, ge=0, le=100)
    asistencia_min: float | None = Field(None, ge=0, le=100)
    mejora: float | None = Field(None, ge=0, le=100)
    recup_max: float | None = Field(None, ge=0, le=100)
    auto_min: float | None = Field(None, ge=0, le=100)
    piso: float | None = Field(None, ge=0, le=100)
    redondeo: Literal[0, 1] | None = None
    tope: float | None = Field(None, ge=100, le=200)

class CategoriaIn(Base):
    nombre: str = Field(min_length=1)
    padre_id: int | None = None
    tiempo: Literal["recientes", "antiguas"] | None = None
    opcional: bool | None = None
    quitar: int | None = Field(None, ge=0)
    mejores: int | None = Field(None, ge=0)
    minimo: float | None = Field(None, ge=0, le=100)
    porcentaje: float = Field(0, ge=0, le=200)  # 0 = cuenta como "sin categoría"

class TareaIn(Base):
    titulo: str = Field(min_length=1)
    categoria_id: int | None = None
    puntos_max: float = Field(100, ge=0)
    calificacion: float | None = Field(None, ge=0)
    esperada: float | None = Field(None, ge=0)
    fecha: date | None = None
    entregada: bool | None = None
    ignorada: bool | None = None
    recuperacion: float | None = Field(None, ge=0)
    sustituye: bool | None = None
    estado: Literal["pendiente", "ausente", "incompleta", "exenta"] | None = None
    peso: float | None = Field(None, ge=0)
    minimo: float | None = Field(None, ge=0, le=100)
    extra_puntos: float | None = Field(None, ge=-1000, le=1000)
    extra_tarea_id: int | None = None
    extra_categoria_id: int | None = None
    enlace: str | None = Field(None, pattern=r"^(https?://.*)?$")

class TareaCambios(TareaIn):
    titulo: str = Field(None, min_length=1)  # manda solo lo que cambie

class ElegirMaterias(BaseModel):
    semestre_id: int  # donde se crean las materias nuevas
    elecciones: dict[str, int | None] = {}  # curso_id -> materia_id (null = crear nueva)
    nunca: list[str] = []  # materias borradas que no se vuelven a mostrar

class ElegirCategorias(BaseModel):
    categorias: dict[str, int | None] = {}  # id de actividad -> categoria_id
