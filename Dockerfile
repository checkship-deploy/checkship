# The release builds for amd64 and arm64 on an amd64 machine. Node and Go run on that machine
# (BUILDPLATFORM), never emulated: npm ci hangs on an emulated arm64.
FROM --platform=$BUILDPLATFORM tonistiigi/xx:1.6.1 AS xx

# Static files, the same for every platform: built once
FROM --platform=$BUILDPLATFORM node:24-alpine AS web_builder
WORKDIR /app
COPY ./cmd/serve/web/package*.json ./cmd/serve/web/.npmrc ./
RUN npm ci
COPY ./cmd/serve/web .
RUN npm run build

FROM --platform=$BUILDPLATFORM golang:1.23-alpine AS builder
COPY --from=xx / /
RUN apk add --no-cache clang lld make
WORKDIR /app
COPY go.* ./
COPY third_party ./third_party
RUN go mod download
# From here on, for the platform of the image. A C library is needed to compile the sqlite3 dependency.
ARG TARGETPLATFORM
RUN xx-apk add --no-cache gcc musl-dev
COPY . .
COPY --from=web_builder /app/out ./cmd/serve/web/out
RUN xx-go --wrap && CGO_ENABLED=1 make build-back && xx-verify checkship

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