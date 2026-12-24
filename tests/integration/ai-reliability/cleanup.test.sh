#!/bin/bash
# Stub every external runtime boundary. No Docker, Next, browser or network access.
set -eu
cd "$(dirname "$0")/../../.."
export DOCKER_HOST=unix:///tmp/fake FOCUSROOM_BROWSER_TOOLS=/tmp
docker() {
  if [[ "$1" == port ]]; then echo '127.0.0.1:54322'; return; fi
  if [[ "$*" == *"begin; update "* ]]; then echo restored; return; fi
  body=$(cat)
  if [[ "$body" == *"select format("* ]]; then
    for i in {1..7}; do echo "update example set cap=null;"; done
  elif [[ "$body" == *'with needed('* ]]; then
    echo adjusted
  fi
}
curl() { echo "$probe"; }
node() {
  if [[ "$1" == --test ]]; then return "$browser_status"; fi
  exec sleep 15
}
sleep() { return 19; }
export -f node docker curl sleep
for scenario in success failure missing_mock; do
  export probe=204 browser_status=0
  case "$scenario" in
    failure) browser_status=19 ;;
    missing_mock) probe=200 ;;
  esac
  status=0
  out=$(bash tests/integration/ai-reliability/verify.sh browser) || status=$?
  if [[ "$scenario" == missing_mock ]]; then
    # The first polling delay ends the test when a 200 response fails the challenge.
    [[ "$status" == 19 && "$out" == *54322* && "$out" != *adjusted* ]]
  else
    [[ "$status" == "$browser_status" && "$out" == *adjusted*restored* ]]
  fi
  echo "$scenario passed"
done
