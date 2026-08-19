#!/usr/bin/env bash
# Kaikei ERP — system function script
# Walks every public module: auth, tenancy, accounts, journal, reports,
# subledgers, HR, POS, F&B, costing, e-barimt stub.
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
BASE="${KAIKEI_API:-http://localhost:3000/api}"
EMAIL="${KAIKEI_EMAIL:-admin@kaikei.mn}"
PASSWORD="${KAIKEI_PASSWORD:-admin123}"
STAMP="$(date +%y%m%d%H%M%S)"
PASS=0
FAIL=0
TOKEN=""

red() { printf '\033[31m%s\033[0m\n' "$*"; }
green() { printf '\033[32m%s\033[0m\n' "$*"; }
cyan() { printf '\033[36m%s\033[0m\n' "$*"; }

json_get() {
  python3 -c "import json,sys
raw=sys.stdin.read()
d=json.loads(raw)
path=sys.argv[1].split('.')
try:
    for p in path:
        if isinstance(d, list):
            d=d[int(p)]
        else:
            d=d[p]
    if isinstance(d,(dict,list)):
        print(json.dumps(d, ensure_ascii=False))
    else:
        print(d)
except Exception:
    sys.exit(1)
" "$1"
}

req() {
  local method="$1"
  local path="$2"
  local data="${3:-}"
  local tmp
  tmp="$(mktemp)"
  local args=(-sS -o "$tmp" -w "%{http_code}" -X "$method" "$BASE$path")
  if [[ -n "${TOKEN}" ]]; then
    args+=(-H "Authorization: Bearer ${TOKEN}")
  fi
  if [[ -n "$data" ]]; then
    args+=(-H "Content-Type: application/json" -d "$data")
  fi
  local code
  code="$(curl "${args[@]}")"
  BODY="$(cat "$tmp")"
  rm -f "$tmp"
  if [[ "$code" =~ ^2 ]]; then
    PASS=$((PASS + 1))
    green "OK  $method $path  ($code)"
  else
    FAIL=$((FAIL + 1))
    red "NG  $method $path  ($code)"
    red "    ${BODY:0:400}"
  fi
}

section() {
  echo
  cyan "== $* =="
}

section "0. Health"
req GET /health

section "1. Auth / tenancy"
req POST /auth/login "{\"email\":\"${EMAIL}\",\"password\":\"${PASSWORD}\"}"
TOKEN="$(printf '%s' "$BODY" | json_get token || true)"
if [[ -z "$TOKEN" ]]; then
  red "Login failed — aborting."
  exit 1
fi
req GET /auth/me
req GET /organization
req GET /branches

section "2. Chart of accounts / masters"
req GET /accounts
CASH_ID="$(printf '%s' "$BODY" | python3 -c 'import json,sys; rows=json.load(sys.stdin); print(next(a["id"] for a in rows if a["code"]=="1100"))')"
CAPITAL_ID="$(printf '%s' "$BODY" | python3 -c 'import json,sys; rows=json.load(sys.stdin); print(next(a["id"] for a in rows if a["code"]=="3100"))')"
FA_ACC_ID="$(printf '%s' "$BODY" | python3 -c 'import json,sys; rows=json.load(sys.stdin); print(next(a["id"] for a in rows if a["code"]=="1400"))')"
req GET /counterparties
req GET /inventory-items
BREAD_ID="$(printf '%s' "$BODY" | python3 -c 'import json,sys; rows=json.load(sys.stdin); print(next(i["id"] for i in rows if i["sku"]=="FG-001"))')"
req GET /employees
EMP_ID="$(printf '%s' "$BODY" | python3 -c 'import json,sys; rows=json.load(sys.stdin); print(rows[0]["id"])')"
req GET /fixed-assets
FA_ID="$(printf '%s' "$BODY" | python3 -c 'import json,sys; rows=json.load(sys.stdin); print(rows[0]["id"])')"
req GET /opening-balances
req GET /report-maps
req POST /report-maps "{\"statement\":\"income\",\"lineKey\":\"other\",\"accountId\":\"${CASH_ID}\"}"
MAP_ID="$(printf '%s' "$BODY" | json_get id || true)"
if [[ -n "${MAP_ID}" ]]; then
  req DELETE "/report-maps/${MAP_ID}"
fi
req POST /opening-inventory "{\"itemId\":\"${BREAD_ID}\",\"qty\":\"2\",\"unitCost\":\"400\",\"asOf\":\"$(date -u +%Y-%m-%dT%H:%M:%SZ)\"}"
INV_OPEN_ID="$(printf '%s' "$BODY" | json_get id || true)"
req GET /opening-inventory
if [[ -n "${INV_OPEN_ID}" ]]; then
  req PATCH "/opening-inventory/${INV_OPEN_ID}" "{\"qty\":\"3\",\"unitCost\":\"400\"}"
fi
req PATCH "/fixed-assets/${FA_ID}" "{\"accumulatedDep\":\"1000.00\",\"name\":\"Demo truck\"}"
req POST /counterparties "{\"code\":\"T${STAMP}\",\"name\":\"Test counterparty\",\"isCustomer\":true,\"isSupplier\":false}"
PARTY_ID="$(printf '%s' "$BODY" | json_get id || true)"
if [[ -n "${PARTY_ID}" ]]; then
  req PATCH "/counterparties/${PARTY_ID}" "{\"name\":\"Test counterparty edited\"}"
  req DELETE "/counterparties/${PARTY_ID}"
fi
req POST /inventory-items "{\"sku\":\"SKU-${STAMP}\",\"name\":\"Test item\",\"sellPrice\":\"1000\",\"avgCost\":\"400\",\"vatRate\":\"10\"}"
ITEM_ID="$(printf '%s' "$BODY" | json_get id || true)"
if [[ -n "${ITEM_ID}" ]]; then
  req PATCH "/inventory-items/${ITEM_ID}" "{\"name\":\"Test item edited\",\"sellPrice\":\"1100\"}"
  req DELETE "/inventory-items/${ITEM_ID}"
fi
req POST /opening-balances "{\"accountId\":\"${CASH_ID}\",\"asOf\":\"$(date -u +%Y-%m-%dT00:00:00Z)\",\"debit\":\"10\",\"credit\":\"0\"}"
OB_ID="$(printf '%s' "$BODY" | json_get id || true)"
if [[ -n "${OB_ID}" ]]; then
  req PATCH "/opening-balances/${OB_ID}" "{\"debit\":\"20\",\"credit\":\"0\"}"
  req DELETE "/opening-balances/${OB_ID}"
fi

section "3. Journal (one window)"
req POST /journals "$(cat <<EOF
{
  "date": "$(date -u +%Y-%m-%dT%H:%M:%SZ)",
  "type": "CASH",
  "description": "Function script cash in ${STAMP}",
  "lines": [
    {"accountId":"${CASH_ID}","side":"DEBIT","amount":"25000.00","memo":"cash"},
    {"accountId":"${CAPITAL_ID}","side":"CREDIT","amount":"25000.00","memo":"capital"}
  ]
}
EOF
)"
JOURNAL_ID="$(printf '%s' "$BODY" | json_get id || true)"
req GET /journals
req GET "/journals?type=CASH&q=Function"
if [[ -n "${JOURNAL_ID}" ]]; then
  req GET "/journals/${JOURNAL_ID}"
  req PATCH "/journals/${JOURNAL_ID}" "$(cat <<EOF
{
  "date": "$(date -u +%Y-%m-%dT%H:%M:%SZ)",
  "type": "CASH",
  "description": "Function script cash in ${STAMP} edited",
  "lines": [
    {"accountId":"${CASH_ID}","side":"DEBIT","amount":"25000.00","memo":"cash"},
    {"accountId":"${CAPITAL_ID}","side":"CREDIT","amount":"25000.00","memo":"capital"}
  ]
}
EOF
)"
  req POST "/journals/${JOURNAL_ID}/post"
fi
req POST /journals "$(cat <<EOF
{
  "date": "$(date -u +%Y-%m-%dT%H:%M:%SZ)",
  "type": "GENERAL",
  "description": "Draft to delete ${STAMP}",
  "lines": [
    {"accountId":"${CASH_ID}","side":"DEBIT","amount":"100.00"},
    {"accountId":"${CAPITAL_ID}","side":"CREDIT","amount":"100.00"}
  ]
}
EOF
)"
DRAFT_ID="$(printf '%s' "$BODY" | json_get id || true)"
if [[ -n "${DRAFT_ID}" ]]; then
  req DELETE "/journals/${DRAFT_ID}"
fi
J_XLSX="${ROOT}/apps/api/.tmp-journal-export.xlsx"
code="$(curl -sS -o "$J_XLSX" -w "%{http_code}" -H "Authorization: Bearer ${TOKEN}" "$BASE/journals/export.xlsx?type=CASH")"
if [[ "$code" == "200" && -s "$J_XLSX" ]]; then
  PASS=$((PASS + 1))
  green "OK  GET /journals/export.xlsx  ($code, $(wc -c < "$J_XLSX") bytes)"
else
  FAIL=$((FAIL + 1))
  red "NG  GET /journals/export.xlsx  ($code)"
fi
rm -f "$J_XLSX"
J_HTML="${ROOT}/apps/api/.tmp-journal-print.html"
code="$(curl -sS -o "$J_HTML" -w "%{http_code}" -H "Authorization: Bearer ${TOKEN}" "$BASE/journals/print?type=CASH")"
if [[ "$code" == "200" && -s "$J_HTML" ]]; then
  PASS=$((PASS + 1))
  green "OK  GET /journals/print  ($code, $(wc -c < "$J_HTML") bytes)"
else
  FAIL=$((FAIL + 1))
  red "NG  GET /journals/print  ($code)"
fi
rm -f "$J_HTML"

section "4. Reports"
req GET /reports/trial-balance
req GET "/reports/general-ledger?accountId=${CASH_ID}"
req GET /reports/financial-position
req GET /reports/income-statement
req GET /reports/equity-changes
req GET /reports/cash-flow
req GET /reports/expense-summary
req GET /reports/notes
XLSX="${ROOT}/apps/api/.tmp-function-export.xlsx"
mkdir -p "$(dirname "$XLSX")"
code="$(curl -sS -o "$XLSX" -w "%{http_code}" -H "Authorization: Bearer ${TOKEN}" "$BASE/reports/export.xlsx")"
if [[ "$code" == "200" && -s "$XLSX" ]]; then
  PASS=$((PASS + 1))
  green "OK  GET /reports/export.xlsx  ($code, $(wc -c < "$XLSX") bytes)"
else
  FAIL=$((FAIL + 1))
  red "NG  GET /reports/export.xlsx  ($code)"
fi
rm -f "$XLSX"

section "5. Subledgers"
req GET /subledgers/ar-ap
req GET /subledgers/inventory
req GET /subledgers/fixed-assets
req GET /subledgers/payroll
req POST "/subledgers/fixed-assets/${FA_ID}/depreciate" "{\"period\":\"$(date -u +%Y-%m-%dT%H:%M:%SZ)\"}"

section "6. Attendance / payroll"
req POST /attendance "$(cat <<EOF
{
  "employeeId":"${EMP_ID}",
  "workDate":"$(date -u +%Y-%m-%dT00:00:00Z)",
  "clockIn":"$(date -u +%Y-%m-%dT01:00:00Z)",
  "clockOut":"$(date -u +%Y-%m-%dT10:00:00Z)",
  "lateMinutes":0,
  "absent":false
}
EOF
)"
req GET /attendance
req POST /attendance/import "{\"csv\":\"code,workDate,clockIn,clockOut,lateMinutes,absent\\nE002,$(date -u +%Y-%m-%d),$(date -u +%Y-%m-%dT01:00:00Z),$(date -u +%Y-%m-%dT10:00:00Z),0,0\"}"
YEAR="$(date -u +%Y)"
MONTH="$(date -u +%m)"
MONTH=$((10#$MONTH))
req POST /payroll "{\"year\":${YEAR},\"month\":${MONTH}}"
PAYROLL_ID="$(printf '%s' "$BODY" | json_get id || true)"
PAYROLL_STATUS="$(printf '%s' "$BODY" | json_get status || true)"
req GET /payroll
if [[ -n "${PAYROLL_ID}" ]]; then
  if [[ "$PAYROLL_STATUS" != "POSTED" ]]; then
    req POST "/payroll/${PAYROLL_ID}/post"
  else
    PASS=$((PASS + 1))
    green "OK  payroll already posted — skip"
  fi
fi

section "7. Retail POS + e-barimt stub"
req POST /pos/checkout "$(cat <<EOF
{"channel":"RETAIL","lines":[{"itemId":"${BREAD_ID}","qty":"1"}]}
EOF
)"
req GET /pos/sales

section "8. F&B POS"
req GET /fnb/tables
TABLE_ID="$(printf '%s' "$BODY" | python3 -c 'import json,sys; rows=json.load(sys.stdin); print(rows[0]["id"] if rows else "")')"
if [[ -z "$TABLE_ID" ]]; then
  req POST /fnb/tables "{\"name\":\"Script table ${STAMP}\",\"seats\":4}"
  TABLE_ID="$(printf '%s' "$BODY" | json_get id || true)"
fi
req POST /fnb/orders "$(cat <<EOF
{"tableId":"${TABLE_ID}","lines":[{"itemId":"${BREAD_ID}","qty":"1"}]}
EOF
)"
ORDER_ID="$(printf '%s' "$BODY" | json_get id || true)"
if [[ -n "${ORDER_ID}" ]]; then
  req POST "/fnb/orders/${ORDER_ID}/checkout"
fi

section "9. Production costing"
req GET /costing/boms
BOM_ID="$(printf '%s' "$BODY" | python3 -c 'import json,sys; rows=json.load(sys.stdin); print(rows[0]["id"] if rows else "")')"
req GET /costing/orders
if [[ -n "${BOM_ID}" ]]; then
  req POST /costing/orders "{\"bomId\":\"${BOM_ID}\",\"qty\":\"1\"}"
  PROD_ID="$(printf '%s' "$BODY" | json_get id || true)"
  if [[ -n "${PROD_ID}" ]]; then
    req POST "/costing/orders/${PROD_ID}/complete"
  fi
fi

echo
cyan "Result: ${PASS} passed, ${FAIL} failed"
if [[ "$FAIL" -gt 0 ]]; then
  exit 1
fi
