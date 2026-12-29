# The app is the same for every platform, so it is built once.
FROM --platform=$BUILDPLATFORM docker.io/library/node:26-alpine@sha256:5f34ae846dc28d3666d2929d94301a3cf79ca946c36f467525ee869dfb171e33 AS app
WORKDIR /src
COPY package.json package-lock.json ./
RUN npm ci --ignore-scripts --no-audit --no-fund
COPY . .
ARG VERSION=dev
RUN VERSION=$VERSION npm run build

FROM --platform=$BUILDPLATFORM docker.io/library/golang:1.27.5-alpine@sha256:8a75a689dd0c842764e6df05ff6d8a06fd2c2824f3668352f747bef28e6b39fa AS server
WORKDIR /src
COPY go.mod main.go headers.json ./
COPY --from=app /src/dist dist
ARG TARGETOS TARGETARCH
# Fixed timestamps and paths, so the same commit gives the same image.
RUN mkdir -p /out/licenses && \
  CGO_ENABLED=0 GOOS=$TARGETOS GOARCH=$TARGETARCH go build -trimpath -buildvcs=false -ldflags="-s -w" -o /out/waddleby-web . && \
  cp /usr/local/go/LICENSE /out/licenses/GO-LICENSE
COPY LICENSE LICENSE.pdfjs LICENSE.sofiasans NOTICE ARTWORK.md /out/licenses/
RUN chmod -R u=rwX,go=rX /out && find /out -exec touch -h -t 197001010000.00 {} +

FROM scratch
COPY --link --from=server /out/ /
USER 10001:10001
EXPOSE 8080
ENTRYPOINT ["/waddleby-web"]
