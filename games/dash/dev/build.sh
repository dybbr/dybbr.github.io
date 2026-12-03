#!/bin/sh
# D11-01 배포용 묶음 만들기: games/dash 폴더에서  sh dev/build.sh
# esbuild 가 필요함 (npm i -g esbuild 또는 ESBUILD=경로 지정)
set -e
ESB=${ESBUILD:-esbuild}
$ESB src/main.js --bundle --format=esm --minify --target=es2019 --outfile=dash.js --log-level=warning
B=$(TZ=Asia/Seoul date +%Y%m%d-%H%M)
echo "{\"build\":\"$B\"}" > version.json
echo "build $B"
