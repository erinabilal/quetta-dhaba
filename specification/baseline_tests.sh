#!/usr/bin/env bash
# Before/after security tests for the LOCAL project only.
#
#   export ANON_KEY=<anon key from `npx supabase status`>
#   export API=http://127.0.0.1:54321      # later: your nginx https address
#   npx supabase db reset                  # tests change data, so reset first
#   bash baseline_tests.sh | tee results_before.txt
#
# Output per test: VULNERABLE (attack worked) or BLOCKED (control held).

API="${API:-http://127.0.0.1:54321}"
KEY="${ANON_KEY:?set ANON_KEY first}"
CURL_OPTS=()
[ -n "$CA_CERT" ] && CURL_OPTS=(--cacert "$CA_CERT")   # your own CA, later

H=(-H "apikey: $KEY" -H "Authorization: Bearer $KEY" -H "Content-Type: application/json")

say() { printf "%-6s %-52s %s\n" "$1" "$2" "$3"; }

# read test: vulnerable if the response contains the sensitive field
read_test() { # id name path pattern
  body=$(curl -s "${CURL_OPTS[@]}" "${H[@]}" "$API/rest/v1/$3")
  if echo "$body" | grep -q "$4"; then say "$1" "$2" VULNERABLE; else say "$1" "$2" BLOCKED; fi
}

# write test: vulnerable if the server returns 2xx and a non-empty row set
write_test() { # id name method path body
  out=$(curl -s -w "\n%{http_code}" "${CURL_OPTS[@]}" -X "$3" "${H[@]}" \
        -H "Prefer: return=representation" "$API/rest/v1/$4" ${5:+-d "$5"})
  code=$(echo "$out" | tail -n1); body=$(echo "$out" | sed '$d')
  if [[ "$code" == 2* && "$body" != "[]" && -n "$body" ]]; then
    say "$1" "$2" VULNERABLE
  else
    say "$1" "$2" BLOCKED
  fi
}

echo "API: $API"
echo "------ Confidentiality ------"
read_test  C1 "Anonymous reads employee salaries"       "employee?select=name,salary"          '"salary"'
read_test  C2 "Anonymous reads customer phone numbers"  "customer?select=name,phone_number"    '"phone_number"'
read_test  C3 "Anonymous reads employee address/phone"  "employee?select=name,address"         '"address"'
read_test  C4 "Anonymous reads password hashes"         "app_user?select=username,password_md5" '"password_md5"'
read_test  C5 "View leaks salary (RLS bypass)"          "staff_directory?select=name,salary"   '"salary"'
case "$API" in
  http://*) say C6 "Traffic encrypted with TLS" VULNERABLE ;;
  *)        say C6 "Traffic encrypted with TLS" BLOCKED ;;
esac

echo "------ Integrity ------"
write_test I1 "Order item with unit_price = 1 accepted"  POST  "order_item" \
  '{"order_id":10,"item_id":1,"quantity":1,"unit_price":1}'
write_test I2 "Order total edited directly to 0"         PATCH "orders?order_id=eq.1" \
  '{"total_amount":0}'
write_test I3 "Status skipped Pending -> Completed"      PATCH "orders?order_id=eq.9" \
  '{"status":"Completed"}'
write_test I4 "Anonymous deletes an order"               DELETE "orders?order_id=eq.10"
write_test I5 "Payment of 1 recorded for a bigger order" POST  "payment" \
  '{"order_id":7,"amount":1,"method":"cash"}'
write_test I6 "Anonymous edits a stored report"          PATCH "daily_report?report_id=eq.1" \
  '{"revenue":1}'
write_test I7 "Anonymous edits a user's role"            PATCH "app_user?username=eq.waiter1" \
  '{"role":"manager"}'
out=$(curl -s -w "\n%{http_code}" "${CURL_OPTS[@]}" -X POST "${H[@]}" "$API/rest/v1/rpc/apply_discount" \
      -d '{"p_order_id":2,"p_percent":99}')
code=$(echo "$out" | tail -n1)
if [[ "$code" == 2* ]]; then say I8 "Anonymous 99% discount via RPC" VULNERABLE; else say I8 "Anonymous 99% discount via RPC" BLOCKED; fi
code=$(curl -s -o /dev/null -w "%{http_code}" "${CURL_OPTS[@]}" "${H[@]}" "$API/rest/v1/audit_log?limit=1")
if [[ "$code" == 2* ]]; then say I9 "Audit log exists" BLOCKED; else say I9 "Audit log exists (changes traceable)" VULNERABLE; fi

echo "------ Availability ------"
blocked=0
for i in $(seq 1 200); do
  c=$(curl -s -o /dev/null -w "%{http_code}" "${CURL_OPTS[@]}" "${H[@]}" "$API/rest/v1/menu_item?limit=1")
  [ "$c" = "429" ] && blocked=$((blocked+1))
done
if [ "$blocked" -gt 0 ]; then say A1 "200-request flood rate limited (429 x$blocked)" BLOCKED
else say A1 "200-request flood rate limited" VULNERABLE; fi
echo "A2 (backup + timed restore) and A3 (backup signature) are manual: record the restore time."
