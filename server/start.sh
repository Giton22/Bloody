#!/bin/sh
# Starts the gateway that fits this processor, and says in plain words if none does. The two may lie next to this
# script: bloody-gateway is the faster one, bloody-gateway-generic runs everywhere.
here=$(dirname "$(readlink -f "$0")")
case "$(uname -m)" in
    x86_64) needs="avx2 bmi2 fma movbe" ;;
    aarch64) needs="asimddp" ;;
    *) echo "Bloody runs on x86-64 and on arm64. This computer is $(uname -m)." >&2; exit 1 ;;
esac
# In a container the folder often belongs to somebody else at first, and "permission denied" helps nobody.
if [ -n "$BLOODY_HOME" ] && [ -d "$BLOODY_HOME" ] && ! [ -w "$BLOODY_HOME" ]; then
    echo "Bloody cannot write into $BLOODY_HOME. Give that folder to the user $(id -u):$(id -g), for example with: chown -R $(id -u):$(id -g) the-folder" >&2
    exit 1
fi
fits=yes
for one in $needs; do grep -qw "$one" "${BLOODY_CPUINFO:-/proc/cpuinfo}" || fits=no; done
if [ $fits = yes ] && [ -x "$here/bloody-gateway" ]; then exec "$here/bloody-gateway" "$@"; fi
if [ -x "$here/bloody-gateway-generic" ]; then exec "$here/bloody-gateway-generic" "$@"; fi
if [ -x "$here/bloody-gateway" ]; then
    echo "The processor of this computer is too old for this build of Bloody: it lacks one of $needs. Take the generic build, bloody-gateway-generic." >&2
else
    echo "There is no bloody-gateway next to $0." >&2
fi
exit 1
