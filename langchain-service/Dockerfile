# LangChain NCO Service Dockerfile
FROM python:3.11-slim

# Set working directory
WORKDIR /app

# Install system dependencies
RUN apt-get update && apt-get install -y \
    gcc \
    && rm -rf /var/lib/apt/lists/*

# Copy requirements first for caching
COPY requirements.txt .

# Install Python dependencies
RUN pip install --no-cache-dir -r requirements.txt

# Copy application code
COPY src/ ./src/

# Create chroma persist directory
RUN mkdir -p /app/chroma_db

# Environment variables
ENV PYTHONUNBUFFERED=1
ENV LANGCHAIN_HOST=0.0.0.0
ENV LANGCHAIN_PORT=6270

# Expose port
EXPOSE 6270

# Health check
HEALTHCHECK --interval=30s --timeout=10s --start-period=5s --retries=3 \
    CMD python -c "import httpx; httpx.get('http://localhost:6270/health')"

# Run the service
CMD ["python", "-m", "uvicorn", "src.main:app", "--host", "0.0.0.0", "--port", "6270"]
