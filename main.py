
import psutil
import subprocess
import os
import platform
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from typing import List, Optional

app = FastAPI(title="Sentinel Backend")

# Enable CORS for the React frontend
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

class DockerContainer(BaseModel):
    id: str
    name: str
    status: str
    image: str

class SystemStats(BaseModel):
    cpu_percent: float
    ram_percent: float
    disk_percent: float
    os_info: str
    containers: List[DockerContainer]

def get_docker_containers():
    """Attempt to fetch running docker containers using the docker CLI."""
    try:
        # We use subprocess to avoid needing a heavy docker library if not desired,
        # but psutil/docker-py would be cleaner. Using a simple command line approach:
        result = subprocess.run(
            ['docker', 'ps', '--format', '{{.ID}}|{{.Names}}|{{.Status}}|{{.Image}}'],
            capture_output=True, text=True, timeout=2
        )
        if result.returncode != 0:
            return []
        
        containers = []
        for line in result.stdout.strip().split('\n'):
            if not line: continue
            parts = line.split('|')
            if len(parts) == 4:
                containers.append(DockerContainer(
                    id=parts[0],
                    name=parts[1],
                    status=parts[2],
                    image=parts[3]
                ))
        return containers
    except Exception:
        return []

@app.get("/api/stats", response_model=SystemStats)
async def get_stats():
    try:
        return SystemStats(
            cpu_percent=psutil.cpu_percent(interval=None),
            ram_percent=psutil.virtual_memory().percent,
            disk_percent=psutil.disk_usage('/').percent,
            os_info=f"{platform.system()} {platform.release()}",
            containers=get_docker_containers()
        )
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@app.post("/api/action/cleanup")
async def cleanup():
    """Executes system cleanup tasks."""
    commands = []
    
    if platform.system() == "Linux":
        # Clear temp files
        commands.append("rm -rf /tmp/*")
        # Optional: Prune docker if available
        commands.append("docker system prune -f --volumes")
    elif platform.system() == "Darwin": # macOS
        commands.append("rm -rf ~/Library/Caches/*")
    
    results = []
    for cmd in commands:
        try:
            subprocess.run(cmd, shell=True, check=True)
            results.append(f"Successfully executed: {cmd}")
        except subprocess.CalledProcessError as e:
            results.append(f"Failed: {cmd} ({str(e)})")
            
    return {"message": "Cleanup sequence completed", "results": results}

if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=8000)
