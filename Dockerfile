# Stage 1: Build the React frontend
FROM node:20-alpine AS frontend
WORKDIR /app
COPY frontend/package*.json ./
RUN npm ci
COPY frontend/ .
RUN npm run build

# Stage 2: Build the Go backend
FROM golang:1.22-alpine AS backend
WORKDIR /app
COPY backend/go.mod backend/go.sum ./
RUN go mod download
COPY backend/ .
RUN CGO_ENABLED=0 GOOS=linux go build -o habits .

# Stage 3: Minimal final image
FROM alpine:3.19
WORKDIR /app
COPY --from=backend /app/habits .
COPY --from=frontend /app/dist ./static
EXPOSE 8080
CMD ["./habits"]
