#!/bin/sh
# Puts the two finished images of a release, bloody-server-amd64.tar.gz and bloody-server-arm64.tar.gz in this folder,
# under one name for both kinds of processor.
#   sh server/push.sh NAME VERSION [latest]
set -eu
for arch in amd64 arm64; do
  docker load -i "bloody-server-$arch.tar.gz"
  docker tag ghcr.io/giton22/bloody:latest "$1:$2-$arch"
  docker push "$1:$2-$arch"
done
docker buildx imagetools create -t "$1:$2" ${3:+-t "$1:$3"} "$1:$2-amd64" "$1:$2-arm64"
docker buildx imagetools inspect "$1:$2" | tee /dev/stderr | grep -c 'Platform: *linux/a[mr][dm]64' | grep -qx 2
