#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
URL=$(grep -E '^NEXT_PUBLIC_POCKETBASE_URL=' .env.local | cut -d= -f2-)
EMAIL=$(grep -E '^POCKETBASE_ADMIN_EMAIL=' .env.local | cut -d= -f2-)
PASS=$(grep -E '^POCKETBASE_ADMIN_PASSWORD=' .env.local | cut -d= -f2-)

TOKEN=$(curl -s --max-time 30 -X POST "$URL/api/collections/_superusers/auth-with-password" \
  -H 'Content-Type: application/json' \
  -d "$(jq -nc --arg i "$EMAIL" --arg p "$PASS" '{identity:$i,password:$p}')" | jq -r .token)

echo "token: ${#TOKEN} chars"

# 1) orders.delivery_slot
ORDERS=$(curl -s --max-time 30 "$URL/api/collections/orders" -H "Authorization: $TOKEN")
HAS_SLOT=$(echo "$ORDERS" | jq '[.fields[]? | select(.name=="delivery_slot")] | length')
if [ "$HAS_SLOT" = "0" ]; then
  echo "$ORDERS" | jq '.fields + [{"name":"delivery_slot","type":"text","required":false,"presentable":false,"min":0,"max":0,"pattern":""}] | {fields:.}' > /tmp/orders-patch.json
  curl -s --max-time 30 -X PATCH "$URL/api/collections/orders" -H "Authorization: $TOKEN" -H 'Content-Type: application/json' --data @/tmp/orders-patch.json | jq -r '.name // .message'
  echo "orders.delivery_slot created"
else
  echo "orders.delivery_slot already exists"
fi

# 2) stock_alerts collection
EXISTS=$(curl -s -o /dev/null -w '%{http_code}' --max-time 30 "$URL/api/collections/stock_alerts" -H "Authorization: $TOKEN")
if [ "$EXISTS" = "200" ]; then
  echo "stock_alerts already exists"
else
  USERS_ID=$(curl -s --max-time 30 "$URL/api/collections/users" -H "Authorization: $TOKEN" | jq -r .id)
  jq -nc --arg uid "$USERS_ID" '{
    name: "stock_alerts",
    type: "base",
    fields: [
      {name:"user", type:"relation", required:true, collectionId:$uid, cascadeDelete:true, minSelect:0, maxSelect:1},
      {name:"product_id", type:"text", required:true},
      {name:"product_name", type:"text"},
      {name:"quantity", type:"number"},
      {name:"status", type:"text"},
      {name:"notified", type:"bool"},
      {name:"created", type:"autodate", onCreate:true, onUpdate:false},
      {name:"updated", type:"autodate", onCreate:true, onUpdate:true}
    ],
    listRule: "user = @request.auth.id",
    viewRule: "user = @request.auth.id",
    createRule: "user = @request.auth.id",
    updateRule: "user = @request.auth.id",
    deleteRule: "user = @request.auth.id"
  }' > /tmp/stock-alerts.json
  curl -s --max-time 30 -X POST "$URL/api/collections" -H "Authorization: $TOKEN" -H 'Content-Type: application/json' --data @/tmp/stock-alerts.json | jq -r '.name // .message'
  echo "stock_alerts created"
fi
