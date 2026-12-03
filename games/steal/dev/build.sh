#!/bin/sh
# D15-01 배포 전: games/steal 폴더에서  sh dev/build.sh  → version.json 번호를 새로 만든다 (묶음 파일은 없음)
set -e
B=$(TZ=Asia/Seoul date +%Y%m%d-%H%M)
echo "{\"build\":\"$B\"}" > version.json
echo "build $B"
