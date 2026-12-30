FROM node:24-bookworm-slim AS runtime
FROM python:3.13-slim-bookworm
COPY --from=runtime /usr/local/bin/node /usr/local/bin/node
RUN apt-get update && apt-get install -y --no-install-recommends ffmpeg ca-certificates libstdc++6 && rm -rf /var/lib/apt/lists/*
WORKDIR /srv
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt && node --version && python -m yt_dlp --version
COPY server.py .
USER 65534:65534
ENV HOST=0.0.0.0 PYTHONDONTWRITEBYTECODE=1
CMD ["python","server.py"]
