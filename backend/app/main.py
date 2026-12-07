from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.api.routes import router as api_router

app = FastAPI(
    title="WebDeportes API",
    description="API ultrarrápida de marcadores deportivos en tiempo real desde Flashscore",
    version="1.0.0",
)

# Configuración de CORS para desarrollo y consumo desde el frontend
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],  # Permite peticiones desde localhost:5175 u otros orígenes
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(api_router)


@app.get("/", summary="Ruta raíz")
async def root():
    return {
        "service": "WebDeportes API",
        "status": "online",
        "docs": "/docs",
        "endpoints": {
            "sports": "/api/sports",
            "scores": "/api/scores/{sport}?day=0",
            "health": "/api/health",
        },
    }
