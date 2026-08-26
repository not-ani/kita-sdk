#!/usr/bin/env sh
set -eu

: "${KITA_API_KEY:?Load KITA_API_KEY from your shell secret manager before running this example}"
: "${KITA_API_BASE:=http://127.0.0.1:8000}"
export KITA_API_KEY KITA_API_BASE

kita() {
  node packages/cli/dist/index.js "$@"
}

wait_for_operation() {
  operation_id=$1
  attempts=0
  while [ "$attempts" -lt 40 ]; do
    operation_json=$(kita get-operation "$operation_id")
    if [ "$(printf '%s' "$operation_json" | jq -r '.status')" = "succeeded" ]; then
      printf '%s' "$operation_json"
      return
    fi
    attempts=$((attempts + 1))
    sleep 0.05
  done
  printf 'Operation %s did not complete\n' "$operation_id" >&2
  return 1
}

application_json=$(printf '%s' '{"borrowerName":"Northstar Coffee"}' | kita create-application)
application_id=$(printf '%s' "$application_json" | jq -r '.id')

document_json=$(kita upload-document "$application_id" examples/cli/financials.csv)
assessment_json=$(kita start-assessment "$application_id")
assessment_id=$(printf '%s' "$assessment_json" | jq -r '.id')
wait_for_operation "$assessment_id" >/dev/null

credit_json=$(kita get-credit-picture "$application_id")
memo_operation_json=$(kita generate-memo "$application_id")
memo_operation_id=$(printf '%s' "$memo_operation_json" | jq -r '.id')
wait_for_operation "$memo_operation_id" >/dev/null

memo_json=$(kita get-memo "$application_id")
jq -n \
  --argjson application "$application_json" \
  --argjson document "$document_json" \
  --argjson creditPicture "$credit_json" \
  --argjson memo "$memo_json" \
  '{application: $application, document: $document, creditPicture: $creditPicture, memo: $memo}'
