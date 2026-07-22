from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.api.routes.health import router as health_router
from app.api.routes.model_configs import router as model_configs_router
from app.api.routes.papers import router as papers_router
from app.api.routes.qa_conversations import router as qa_conversations_router
from app.api.routes.retrieval import router as retrieval_router
from app.api.routes.search import router as search_router
from app.core.config import settings
from app.tasks.paper_ingest_worker import paper_ingest_worker


@asynccontextmanager
async def lifespan(app: FastAPI):
    paper_ingest_worker.start()
    try:
        yield
    finally:
        await paper_ingest_worker.stop()


app = FastAPI(title=settings.app_name, lifespan=lifespan)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.resolved_cors_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(health_router, prefix="/api")
app.include_router(model_configs_router, prefix="/api")
app.include_router(papers_router, prefix="/api")
app.include_router(qa_conversations_router, prefix="/api")
app.include_router(retrieval_router, prefix="/api")
app.include_router(search_router, prefix="/api")


@app.get("/")
def read_root() -> dict[str, str]:
    return {"service": settings.app_name, "status": "ok"}
