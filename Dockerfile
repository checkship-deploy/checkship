FROM node:24-alpine AS web_builder
WORKDIR /app
COPY ./cmd/serve/web/package*.json ./cmd/serve/web/.npmrc ./
RUN npm ci
COPY ./cmd/serve/web .
RUN npm run build

FROM golang:1.23-alpine AS builder
# build-base needed to compile the sqlite3 dependency
RUN apk add --update-cache build-base
WORKDIR /app
COPY go.* ./
COPY third_party ./third_party
RUN go mod download
COPY . .
COPY --from=web_builder /app/out ./cmd/serve/web/out
RUN make build-back

FROM alpine:3.16
LABEL org.opencontainers.image.authors="checkship-deploy" \
    org.opencontainers.image.source="https://github.com/checkship-deploy/checkship"
RUN apk add --update-cache openssh-client && \
    rm -rf /var/cache/apk/*
ENV DATA_PATH=/checkship/data
WORKDIR /app
COPY --from=builder /app/checkship ./
EXPOSE 8080
CMD ["./checkship", "-c", "/checkship/data/conf.yml", "serve"]