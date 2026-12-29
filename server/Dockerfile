# Bloody for a server at home that runs all the time, for amd64 and arm64. How to use it: docs/homelab.md
FROM debian:trixie-slim AS build
ARG BLOOD=0.0.26
ARG BLOOD_AMD64=48d8559540831112ae35d5699db990eec5176566eee8e3ac29505fd34e62c1e6
ARG BLOOD_ARM64=5dfb7513c951b806aa32caf6c2bfedefd07e509571634624f5f27062ad219870
RUN apt-get update && apt-get install -y --no-install-recommends ca-certificates clang curl git libc6-dev lld && rm -rf /var/lib/apt/lists/*
RUN set -e; case "$(uname -m)" in x86_64) host=linux-x86_64 sum=$BLOOD_AMD64 ;; aarch64) host=linux-arm64 sum=$BLOOD_ARM64 ;; *) echo "Only amd64 and arm64." >&2; exit 1 ;; esac; \
    curl -fsSLo /tmp/blood.tar.gz "https://github.com/anomalyco/blood/releases/download/v$BLOOD/blood-$BLOOD-$host.tar.gz"; \
    echo "$sum  /tmp/blood.tar.gz" | sha256sum -c -; mkdir /opt/blood; tar -xzf /tmp/blood.tar.gz -C /opt/blood; rm /tmp/blood.tar.gz
WORKDIR /src
COPY package.lock package.blood workspace.blood ./
COPY core core
COPY gateway gateway
COPY cli cli
COPY desktop desktop
COPY draw draw
COPY phone phone
# "generic" runs on every processor of its kind, also on an old one without AVX2.
ENV PATH="/opt/blood:$PATH" BLOOD_TOOLCHAIN=local BLOOD_CC=clang BLOOD_CPU=generic NO_COLOR=1
RUN blood pkg fetch && blood build bloody.gateway.main -o /out/bloody-gateway-generic

FROM debian:trixie-slim
LABEL org.opencontainers.image.source=https://github.com/Giton22/Bloody
# A newer curl than the one of trixie, from its backports.
RUN echo "deb http://deb.debian.org/debian trixie-backports main" > /etc/apt/sources.list.d/backports.list && apt-get update && apt-get install -y --no-install-recommends ca-certificates openssl tzdata && apt-get install -y --no-install-recommends -t trixie-backports curl && rm -rf /var/lib/apt/lists/* && mkdir -p /data /work /meet && chmod 777 /data /meet
COPY --from=build /out/ /app/
COPY web /app/web
COPY LICENSE docs/licences.txt /app/
COPY server/start.sh /app/bloody-gateway-start
RUN chmod 755 /app/bloody-gateway-start && ln -s /app/bloody-gateway-start /usr/local/bin/bloody-gateway
ENV BLOODY_HOME=/data BLOODY_KEYS=file BLOODY_WEB=/app/web BLOODY_FOLDERS=/work HOME=/tmp
USER 1000:1000
EXPOSE 7717
VOLUME /data
HEALTHCHECK --interval=30s --timeout=5s --start-period=20s CMD ["curl", "-fsS", "-o", "/dev/null", "http://127.0.0.1:7717/"]
CMD ["bloody-gateway", "--server", "--network", "/work"]
