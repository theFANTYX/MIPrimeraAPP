"""Variables de entorno y configuración."""
import os
from pathlib import Path
from dotenv import load_dotenv

ROOT = Path(__file__).resolve().parent.parent.parent
load_dotenv(ROOT / ".env")

PROD = bool(os.getenv("RENDER"))
SECRET_KEY = os.getenv("SECRET_KEY") or ("" if PROD else "solo-para-desarrollo")
if not SECRET_KEY:
    raise RuntimeError("Falta SECRET_KEY")
DATABASE_URL = os.getenv("DATABASE_URL") or f"sqlite:///{ROOT / 'local.db'}"
if PROD and DATABASE_URL.startswith("sqlite"):
    raise RuntimeError("Falta DATABASE_URL")
DATABASE_URL = DATABASE_URL.replace("postgresql://", "postgresql+psycopg://", 1)
BASE_URL = (os.getenv("BASE_URL") or os.getenv("RENDER_EXTERNAL_URL") or "http://localhost:8000").rstrip("/")
FRONT_URL = os.getenv("FRONT_URL") or ("/" if PROD else "http://localhost:5173")
GOOGLE_ID = os.getenv("GOOGLE_CLIENT_ID", "")
GOOGLE_SECRET = os.getenv("GOOGLE_CLIENT_SECRET", "")
