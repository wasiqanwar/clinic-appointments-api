#!/usr/bin/env bash
set -euo pipefail
API="${API_URL:-http://localhost:3000}"

echo "Health:"
curl -sS "$API/health"
echo

EMAIL="demo.$(date +%s)@harbor-family.example"
echo "Register $EMAIL"
REGISTER=$(curl -sS -X POST "$API/auth/register" \
  -H 'content-type: application/json' \
  -d "{\"name\":\"Demo Owner\",\"email\":\"$EMAIL\",\"password\":\"ClinicDemo123!\"}")
TOKEN=$(node -e 'const s=process.argv[1]; process.stdout.write(JSON.parse(s).accessToken)' "$REGISTER")

echo "Create clinic"
CLINIC=$(curl -sS -X POST "$API/clinics" \
  -H "authorization: Bearer $TOKEN" \
  -H 'content-type: application/json' \
  -d '{"name":"Demo Clinic"}')
CLINIC_ID=$(node -e 'const s=process.argv[1]; const j=JSON.parse(s); process.stdout.write(j.id||j._id)' "$CLINIC")

echo "Issue clinic token"
SCOPED=$(curl -sS -X POST "$API/auth/clinic/$CLINIC_ID" \
  -H "authorization: Bearer $TOKEN")
CLINIC_TOKEN=$(node -e 'const s=process.argv[1]; process.stdout.write(JSON.parse(s).accessToken)' "$SCOPED")

echo "List patients (should be empty):"
curl -sS "$API/patients" -H "authorization: Bearer $CLINIC_TOKEN"
echo
echo "Demo finished. Open the web app at ${WEB_URL:-http://localhost:3001} and watch the board after you book an appointment."
