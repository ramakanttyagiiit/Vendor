import os
import uvicorn

if __name__ == "__main__":
    port = int(os.environ.get("PORT", 8080))
    uvicorn.run(
        "app.main:app",
        host="0.0.0.0",
        port=port,
        workers=4,
        loop="uvloop",
        http="httptools",
        access_log=False,
        log_level="info",
    )
