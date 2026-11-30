#!/bin/bash
# Jelly plans a trip, against tests/fake-groq.js and tests/fake-places.js: only real places survive
# (a made-up key and an invented place with coordinates are dropped), nothing changes until Saani
# applies, a plan can't be applied twice, and a plan built on an older version of the trip is refused.
B=${BASE_URL:-http://localhost:3000}
D=${TEST_TMP:?run these through tests/run.sh}
ROOT=${ROOT:-$(cd "$(dirname "$0")/.." && pwd)}
SA=$D/tj-sa.jar; FR=$D/tj-fr.jar; rm -f "$SA" "$FR"
pass=0; failn=0
check() {
  local name=$1 exp=$2; shift 2
  local code
  code=$(curl -s -D "$D/headers" -o "$D/body" -w '%{http_code}' -m 60 "$@")
  if [[ "$code" == "$exp" ]]; then pass=$((pass+1)); printf 'PASS %-58s %s\n' "$name" "$code"
  else failn=$((failn+1)); printf 'FAIL %-58s got %s want %s  %s\n' "$name" "$code" "$exp" "$(head -c 220 "$D/body")"; fi
}
expect() {
  if grep -qi -- "$2" "${4:-$D/body}"; then found=1; else found=0; fi
  if [[ "$3" == absent ]]; then want=0; else want=1; fi
  if [[ $found == $want ]]; then pass=$((pass+1)); printf 'PASS %-58s\n' "$1"; else failn=$((failn+1)); printf 'FAIL %-58s (pattern %s %s)\n' "$1" "$2" "$3"; fi
}
same() { if [[ "$2" == "$3" ]]; then pass=$((pass+1)); printf 'PASS %-58s\n' "$1"; else failn=$((failn+1)); printf 'FAIL %-58s (%s vs %s)\n' "$1" "$2" "$3"; fi; }
jget() { node -e "let d=JSON.parse(require('fs').readFileSync('$D/body','utf8'));const v=eval('d'+process.argv[1]);console.log(v===undefined||v===null?'':v)" "$1"; }
J=(-H 'Content-Type: application/json')
# a fresh free-tier minute before each plan, as in tests/assistant.sh (and no pause left from a 429)
fresh_minute() { node -e "const f='$ROOT/.data/groq-usage.json';if(!require('fs').existsSync(f))process.exit();const u=JSON.parse(require('fs').readFileSync(f,'utf8'));Object.assign(u['free-tier'],{minuteRequests:0,minuteTokens:0,minuteOutput:0,pausedUntil:0});require('fs').writeFileSync(f,JSON.stringify(u))"; }
curl -s -o /dev/null -c "$SA" $B/hello/CHANGE-ME-1
curl -s -o /dev/null -c "$FR" $B/hello/CHANGE-ME-2
GUIDE=$(node -e "console.log(require('$ROOT/src/content/data/places.json')[0].id)")

echo "--- a trip with one stop"
check "create a trip" 201 -b "$SA" -X POST "${J[@]}" -d '{"title":"Jelly weekend","startDate":"2026-12-05","endDate":"2026-12-07"}' $B/api/trips
TR=$(jget .id)
check "add a guide place at 10:00" 201 -b "$SA" -X POST "${J[@]}" -d "{\"placeId\":\"$GUIDE\",\"day\":\"2026-12-05\",\"time\":\"10:00\"}" $B/api/trips/$TR/stops
S1=$(jget .id)

echo "--- Jelly plans"
check "she sees Jelly is awake" 200 -b "$SA" $B/api/trips/$TR/jelly
expect "ready" '"ready":true'
check "a friend can't ask Jelly 403" 403 -b "$FR" -X POST "${J[@]}" -d '{"brief":"x"}' $B/api/trips/$TR/jelly
fresh_minute
check "ask Jelly to plan" 200 -b "$SA" -X POST "${J[@]}" -d '{"brief":"lots of food","day":"2026-12-05"}' $B/api/trips/$TR/jelly
PID=$(jget .proposal.id)
same "her summary" "$(jget .proposal.summary)" "FAKE-TRIP-PLAN"
same "made-up and invented places are dropped" "$(jget .proposal.changes.length)" "2"
expect "the invented place is gone" 'Invented Bar' absent
same "the add is first" "$(jget .proposal.changes[0].op)" "add"
same "the move is second" "$(jget .proposal.changes[1].op)" "move"
expect "her brief went to Groq" 'lots of food' present "$D/groq-req-last.json"
expect "the shortlist went to Groq" 'P1 |' present "$D/groq-req-last.json"
check "nothing changed yet" 200 -b "$SA" $B/api/trips/$TR
same "still one stop" "$(jget .stops.length)" "1"
expect "her plans aren't in the trip itself" 'proposals' absent
check "the plan is listed" 200 -b "$SA" $B/api/trips/$TR/jelly
same "one open plan" "$(jget .proposals.length)" "1"

echo "--- Saani applies"
check "a friend can't apply 403" 403 -b "$FR" -X POST "${J[@]}" -d '{"action":"apply"}' $B/api/trips/$TR/proposals/$PID
check "a plan under another trip 404" 404 -b "$SA" -X POST "${J[@]}" -d '{"action":"apply"}' $B/api/trips/tr_nope/proposals/$PID
check "apply all" 200 -b "$SA" -X POST "${J[@]}" -d '{"action":"apply"}' $B/api/trips/$TR/proposals/$PID
same "two applied" "$(jget .applied)" "2"
check "the trip now" 200 -b "$SA" $B/api/trips/$TR
same "two stops" "$(jget .stops.length)" "2"
same "her stop moved to 11:00" "$(jget ".stops.find(s=>s.id==='$S1').time")" "11:00"
NEW=$(jget ".stops.find(s=>s.id!=='$S1').placeId")
same "the new stop is from the guide" "$(jget ".stops.find(s=>s.id!=='$S1').source")" "guide"
same "at lunch" "$(jget ".stops.find(s=>s.id!=='$S1').time")" "13:00"
GLAT=$(node -e "const p=require('$ROOT/src/content/data/places.json').find(x=>x.id==='$NEW');console.log(p?p.lat:'missing')")
same "its coordinates come from the guide" "$(jget ".stops.find(s=>s.id!=='$S1').lat")" "$GLAT"
check "applying twice is refused" 409 -b "$SA" -X POST "${J[@]}" -d '{"action":"apply"}' $B/api/trips/$TR/proposals/$PID
check "no plans left open" 200 -b "$SA" $B/api/trips/$TR/jelly
same "none open" "$(jget .proposals.length)" "0"

echo "--- a plan for an older trip is refused"
fresh_minute
check "ask again" 200 -b "$SA" -X POST "${J[@]}" -d '{"day":"2026-12-05"}' $B/api/trips/$TR/jelly
PID2=$(jget .proposal.id)
check "she changes a stop meanwhile" 200 -b "$SA" -X PATCH "${J[@]}" -d '{"time":"09:30"}' $B/api/trips/$TR/stops/$S1
check "the old plan is refused 409" 409 -b "$SA" -X POST "${J[@]}" -d '{"action":"apply"}' $B/api/trips/$TR/proposals/$PID2
expect "she is told why" 'plan changed'
check "and it drops off the list" 200 -b "$SA" $B/api/trips/$TR/jelly
same "none open" "$(jget .proposals.length)" "0"

echo "--- keep my plan"
fresh_minute
check "ask again" 200 -b "$SA" -X POST "${J[@]}" -d '{"day":"2026-12-05"}' $B/api/trips/$TR/jelly
PID3=$(jget .proposal.id)
check "dismiss it" 200 -b "$SA" -X POST "${J[@]}" -d '{"action":"dismiss"}' $B/api/trips/$TR/proposals/$PID3
check "it can't be applied after" 409 -b "$SA" -X POST "${J[@]}" -d '{"action":"apply"}' $B/api/trips/$TR/proposals/$PID3
check "the trip didn't change" 200 -b "$SA" $B/api/trips/$TR
same "still two stops" "$(jget .stops.length)" "2"

echo "--- a trip to Bergamo is planned round Bergamo"
check "create a Bergamo trip" 201 -b "$SA" -X POST "${J[@]}" -d '{"title":"Day trip to Bergamo","startDate":"2026-12-05","endDate":"2026-12-05"}' $B/api/trips
TB=$(jget .id)
fresh_minute
check "ask Jelly for Bergamo" 200 -b "$SA" -X POST "${J[@]}" -d '{"day":"2026-12-05"}' $B/api/trips/$TB/jelly
expect "she is told the trip is round Bergamo" 'around Bergamo' present "$D/groq-req-last.json"
expect "and to keep each day in one town" 'one town' present "$D/groq-req-last.json"
check "delete the Bergamo trip" 200 -b "$SA" -X DELETE $B/api/trips/$TB

echo "--- Groq busy"
fresh_minute
check "a busy Groq says when to retry 429" 429 -b "$SA" -X POST "${J[@]}" -d '{"brief":"SLOW-DOWN please"}' $B/api/trips/$TR/jelly
expect "Retry-After 42" 'retry-after: 42' present "$D/headers"

echo "--- deleting the trip takes her plans too"
fresh_minute
check "ask once more" 200 -b "$SA" -X POST "${J[@]}" -d '{"day":"2026-12-05"}' $B/api/trips/$TR/jelly
check "delete the trip" 200 -b "$SA" -X DELETE $B/api/trips/$TR
if grep -q "$TR" "$ROOT/.data/tripProposals.json" 2>/dev/null; then failn=$((failn+1)); echo "FAIL its plans are gone"; else pass=$((pass+1)); echo "PASS its plans are gone"; fi

echo; echo "passed=$pass failed=$failn"
[ "$failn" -eq 0 ]
