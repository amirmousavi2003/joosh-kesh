FROM python:3.12-slim

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1

WORKDIR /app

# libpq-dev + gcc are required to build psycopg2 against PostgreSQL's
# client library; removed from the apt cache afterward to keep the
# image lean (still needed at runtime via the .so files psycopg2 links).
RUN apt-get update && apt-get install -y --no-install-recommends \
    libpq-dev \
    gcc \
    && rm -rf /var/lib/apt/lists/*

COPY requirements/ requirements/

ARG ENVIRONMENT=local
RUN pip install --no-cache-dir -r requirements/${ENVIRONMENT}.txt

COPY . .

EXPOSE 8000
