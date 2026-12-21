#!/usr/bin/env bash
set -euo pipefail

FUNCTION_NAME=deadline-check
ROLE_NAME=deadline-check-execution-role
RULE_NAME=deadline-check-daily
STATEMENT_ID=allow-deadline-check-eventbridge

python3 - <<'PY' > /tmp/deadline-lambda-environment.json
import json
import os

print(json.dumps({
    "Variables": {
        "PGHOST": "db",
        "PGPORT": "5432",
        "PGDATABASE": os.environ["POSTGRES_DB"],
        "PGUSER": os.environ["POSTGRES_USER"],
        "PGPASSWORD": os.environ["POSTGRES_PASSWORD"],
        "TELEGRAM_BOT_TOKEN": os.environ.get("TELEGRAM_BOT_TOKEN", ""),
    }
}))
PY

if ! awslocal iam get-role --role-name "$ROLE_NAME" >/dev/null 2>&1; then
  awslocal iam create-role \
    --role-name "$ROLE_NAME" \
    --assume-role-policy-document '{"Version":"2012-10-17","Statement":[{"Effect":"Allow","Principal":{"Service":"lambda.amazonaws.com"},"Action":"sts:AssumeRole"}]}' \
    >/dev/null
fi

ROLE_ARN="arn:aws:iam::000000000000:role/$ROLE_NAME"
ENVIRONMENT="file:///tmp/deadline-lambda-environment.json"

if awslocal lambda get-function --function-name "$FUNCTION_NAME" >/dev/null 2>&1; then
  awslocal lambda update-function-code \
    --function-name "$FUNCTION_NAME" \
    --zip-file fileb:///opt/lambda/function.zip \
    >/dev/null
  awslocal lambda wait function-updated-v2 --function-name "$FUNCTION_NAME"
  awslocal lambda update-function-configuration \
    --function-name "$FUNCTION_NAME" \
    --runtime nodejs22.x \
    --handler src/lambda.handler \
    --role "$ROLE_ARN" \
    --timeout 60 \
    --memory-size 512 \
    --environment "$ENVIRONMENT" \
    >/dev/null
else
  awslocal lambda create-function \
    --function-name "$FUNCTION_NAME" \
    --runtime nodejs22.x \
    --handler src/lambda.handler \
    --role "$ROLE_ARN" \
    --timeout 60 \
    --memory-size 512 \
    --zip-file fileb:///opt/lambda/function.zip \
    --environment "$ENVIRONMENT" \
    >/dev/null
fi
awslocal lambda wait function-active-v2 --function-name "$FUNCTION_NAME"

RULE_ARN=$(awslocal events put-rule \
  --name "$RULE_NAME" \
  --schedule-expression 'cron(0 11 * * ? *)' \
  --state ENABLED \
  --description 'Verifica prazos diariamente às 08:00 no horário de Fortaleza (UTC-3).' \
  --query RuleArn \
  --output text)

if ! awslocal lambda get-policy \
  --function-name "$FUNCTION_NAME" \
  --query Policy \
  --output text 2>/dev/null | grep -q "$STATEMENT_ID"; then
  awslocal lambda add-permission \
    --function-name "$FUNCTION_NAME" \
    --statement-id "$STATEMENT_ID" \
    --action lambda:InvokeFunction \
    --principal events.amazonaws.com \
    --source-arn "$RULE_ARN" \
    >/dev/null
fi

python3 - "$FUNCTION_NAME" <<'PY' > /tmp/deadline-lambda-targets.json
import json
import sys

function_name = sys.argv[1]
print(json.dumps([{
    "Id": "deadline-check-lambda",
    "Arn": f"arn:aws:lambda:us-east-1:000000000000:function:{function_name}",
    "Input": "{}",
}]))
PY

awslocal events put-targets \
  --rule "$RULE_NAME" \
  --targets file:///tmp/deadline-lambda-targets.json \
  >/dev/null

echo "[LocalStack] Lambda $FUNCTION_NAME deployed and scheduled with EventBridge rule $RULE_NAME ($RULE_ARN)."
