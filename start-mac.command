#!/bin/bash
cd "$(dirname "$0")" || exit 1
if ! command -v node >/dev/null 2>&1; then
  echo "이 기능은 Node.js가 필요합니다. 사용법.md의 방 코드 서버 실행 안내를 확인하세요."
  echo "HTML 파일의 AI 연습 / 같은 기기 대전 / P2P 직접 연결은 Node.js 없이 사용할 수 있습니다."
  read -r -p "Enter를 누르면 닫힙니다."
  exit 1
fi
node server.cjs
read -r -p "Enter를 누르면 닫힙니다."
