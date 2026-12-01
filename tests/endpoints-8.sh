#!/bin/bash
# Part 8: the Milano trip planner: real places only, friends see only trips shared with them.
# Needs tests/fake-places.js (Google Places + OpenStreetMap stand-in) and the extra friend "envfriend".
B=${BASE_URL:-http://localhost:3000}
D=${TEST_TMP:?run these through tests/run.sh}
ROOT=${ROOT:-$(cd "$(dirname "$0")/.." && pwd)}
SA=$D/p8-sa.jar; FR=$D/p8-fr.jar; EF=$D/p8-ef.jar; rm -f "$SA" "$FR" "$EF"
pass=0; failn=0
check() {
  local name=$1 exp=$2; shift 2
  local code
  code=$(curl -s -o "$D/body" -w '%{http_code}' -m 30 "$@")
  if [[ "$code" == "$exp" ]]; then pass=$((pass+1)); printf 'PASS %-56s %s\n' "$name" "$code"
  else failn=$((failn+1)); printf 'FAIL %-56s got %s want %s  %s\n' "$name" "$code" "$exp" "$(head -c 220 "$D/body")"; fi
}
expect() {
  if grep -q -- "$2" "$D/body"; then found=1; else found=0; fi
  if [[ "$3" == absent ]]; then want=0; else want=1; fi
  if [[ $found == $want ]]; then pass=$((pass+1)); printf 'PASS %-56s\n' "$1"; else failn=$((failn+1)); printf 'FAIL %-56s (pattern %s %s)\n' "$1" "$2" "$3"; fi
}
jget() { node -e "let d=JSON.parse(require('fs').readFileSync('$D/body','utf8'));const v=eval('d'+process.argv[1]);console.log(v===undefined||v===null?'':v)" "$1"; }
J=(-H 'Content-Type: application/json')
curl -s -o /dev/null -c "$SA" $B/hello/CHANGE-ME-1
curl -s -o /dev/null -c "$FR" $B/hello/CHANGE-ME-2
curl -s -o /dev/null -c "$EF" $B/hello/ENV-FRIEND-TEST
GUIDE=$(node -e "console.log(require('$ROOT/src/content/data/places.json')[0].id)")

echo "--- trips"
check "signed out can't list trips 401" 401 $B/api/trips
check "friend can't create a trip 403" 403 -b "$FR" -X POST "${J[@]}" -d '{"title":"x","startDate":"2026-12-05","endDate":"2026-12-07"}' $B/api/trips
check "a trip needs a name" 400 -b "$SA" -X POST "${J[@]}" -d '{"title":"","startDate":"2026-12-05","endDate":"2026-12-07"}' $B/api/trips
check "it can't end before it starts" 400 -b "$SA" -X POST "${J[@]}" -d '{"title":"x","startDate":"2026-12-07","endDate":"2026-12-05"}' $B/api/trips
check "it can't be months long" 400 -b "$SA" -X POST "${J[@]}" -d '{"title":"x","startDate":"2026-12-01","endDate":"2027-03-05"}' $B/api/trips
check "create a trip" 201 -b "$SA" -X POST "${J[@]}" -d '{"title":"Christmas weekend","startDate":"2026-12-05","endDate":"2026-12-07","budget":150}' $B/api/trips
TR=$(jget .id)

echo "--- real places only"
check "search needs two letters" 400 -b "$SA" -X POST "${J[@]}" -d '{"q":"a"}' $B/api/trips/places/search
check "search finds a Google place" 200 -b "$SA" -X POST "${J[@]}" -d '{"q":"Fake Cafe"}' $B/api/trips/places/search
expect "it is Fake Cafe from Google" '"source":"google"'
TOK=$(jget .found[0].token)
check "a place outside Milano is dropped" 200 -b "$SA" -X POST "${J[@]}" -d '{"q":"Faraway"}' $B/api/trips/places/search
expect "nothing from Paris" 'Faraway' absent
check "OpenStreetMap is the fallback" 200 -b "$SA" -X POST "${J[@]}" -d '{"q":"OnlyOSM"}' $B/api/trips/places/search
expect "found by OpenStreetMap" '"source":"osm"'
OSMTOK=$(jget .found[0].token)
check "guide places show up in search" 200 -b "$SA" -X POST "${J[@]}" -d '{"q":"Lu"}' $B/api/trips/places/search
check "typed coordinates are refused" 400 -b "$SA" -X POST "${J[@]}" -d '{"name":"Invented","lat":45.46,"lng":9.19,"day":"2026-12-05"}' $B/api/trips/$TR/stops
check "a forged token is refused" 400 -b "$SA" -X POST "${J[@]}" -d '{"token":"abc.def.ghi","day":"2026-12-05"}' $B/api/trips/$TR/stops
check "add the Google place" 201 -b "$SA" -X POST "${J[@]}" -d "{\"token\":\"$TOK\",\"day\":\"2026-12-05\",\"time\":\"10:00\",\"minutes\":60,\"cost\":12.5}" $B/api/trips/$TR/stops
expect "with its real address" 'Via Finta 1'
S1=$(jget .id)
check "add the OpenStreetMap place" 201 -b "$SA" -X POST "${J[@]}" -d "{\"token\":\"$OSMTOK\",\"day\":\"2026-12-05\",\"time\":\"10:30\"}" $B/api/trips/$TR/stops
check "add a guide place" 201 -b "$SA" -X POST "${J[@]}" -d "{\"placeId\":\"$GUIDE\",\"day\":\"2026-12-06\"}" $B/api/trips/$TR/stops
expect "marked as from the guide" '"source":"guide"'
S3=$(jget .id)
check "add an event" 201 -b "$SA" -X POST "${J[@]}" -d '{"eventId":"dali-moda","day":"2026-12-06","time":"15:00"}' $B/api/trips/$TR/stops
expect "marked as an event" '"source":"event"'
check "an unknown guide place is refused" 400 -b "$SA" -X POST "${J[@]}" -d '{"placeId":"nope","day":"2026-12-06"}' $B/api/trips/$TR/stops
check "a day outside the trip is refused" 400 -b "$SA" -X POST "${J[@]}" -d "{\"placeId\":\"$GUIDE\",\"day\":\"2026-12-20\"}" $B/api/trips/$TR/stops
check "a bad time is refused" 400 -b "$SA" -X POST "${J[@]}" -d "{\"placeId\":\"$GUIDE\",\"day\":\"2026-12-06\",\"time\":\"25:99\"}" $B/api/trips/$TR/stops

echo "--- editing the plan"
check "move a stop to another day" 200 -b "$SA" -X PATCH "${J[@]}" -d '{"day":"2026-12-07","note":"book ahead"}' $B/api/trips/$TR/stops/$S3
check "the place can't be swapped" 200 -b "$SA" -X PATCH "${J[@]}" -d '{"name":"Hacked","lat":1,"lng":1}' $B/api/trips/$TR/stops/$S3
expect "name is unchanged" 'Hacked' absent
check "reorder needs every stop of the day" 400 -b "$SA" -X POST "${J[@]}" -d '{"day":"2026-12-05","ids":["ts_nope"]}' $B/api/trips/$TR/stops/reorder
check "read the trip" 200 -b "$SA" $B/api/trips/$TR
S2=$(jget .stops[1].id)
check "reorder a day" 200 -b "$SA" -X POST "${J[@]}" -d "{\"day\":\"2026-12-05\",\"ids\":[\"$S2\",\"$S1\"]}" $B/api/trips/$TR/stops/reorder
check "a repeated stop is refused" 400 -b "$SA" -X POST "${J[@]}" -d "{\"day\":\"2026-12-05\",\"ids\":[\"$S2\",\"$S2\"]}" $B/api/trips/$TR/stops/reorder
check "read the reordered trip" 200 -b "$SA" $B/api/trips/$TR
expect "the dragged stop takes the first time slot" '"id":"'"$S2"'"[^}]*"time":"10:00"'
expect "the other stop moves to the next slot" '"id":"'"$S1"'"[^}]*"time":"10:30"'

echo "--- weather and legs"
check "mark a stop outdoors, as a park" 200 -b "$SA" -X PATCH "${J[@]}" -d '{"category":"park","outdoor":true,"tip":"Go before the crowds."}' $B/api/trips/$TR/stops/$S1
expect "kept the kind" '"category":"park"'
check "an unknown kind is refused" 400 -b "$SA" -X PATCH "${J[@]}" -d '{"category":"spaceport"}' $B/api/trips/$TR/stops/$S1
check "weather and legs" 200 -b "$SA" $B/api/trips/$TR/world
expect "with the forecast" '"2026-12-05":{"max":14'
expect "rain flagged" '"rain":true'
expect "a leg between the two timed stops, in the order she set" '"from":"'"$S2"'","to":"'"$S1"'"'
expect "with a street path" '"path":\[\['
check "calendar file" 200 -b "$SA" $B/api/trips/$TR/ics
expect "has events" 'BEGIN:VEVENT'
expect "with the address" 'Via Finta 1'

echo "--- place details"
check "details of the Google stop" 200 -b "$SA" "$B/api/trips/$TR/details?refs=$S1,ts_nope"
expect "with its rating" '"rating":4.6'
expect "with a review" 'pistachio cornetto'
expect "unknown refs are skipped" 'ts_nope' absent
expect "no Google photo name leaks" 'places/gp-fake-cafe/photos' absent
check "photo is a redirect" 302 -b "$SA" "$B/api/trips/photo?k=gp_gp-fake-cafe&i=0"
check "a forged photo key is refused" 404 -b "$SA" "$B/api/trips/photo?k=../../etc&i=0"
check "a photo index out of range is refused" 404 -b "$SA" "$B/api/trips/photo?k=gp_gp-fake-cafe&i=9"
check "signed out can't fetch photos" 401 "$B/api/trips/photo?k=gp_gp-fake-cafe&i=0"

echo "--- sharing with friends"
check "unshared friend can't open it" 404 -b "$EF" $B/api/trips/$TR
check "unshared friend can't read weather and legs" 404 -b "$EF" $B/api/trips/$TR/world
check "unshared friend can't read details" 404 -b "$EF" "$B/api/trips/$TR/details?refs=$S1"
check "unshared friend can't fetch its photos" 404 -b "$EF" "$B/api/trips/photo?k=gp_gp-fake-cafe&i=0"
check "share with a friend" 200 -b "$SA" -X PATCH "${J[@]}" -d '{"sharedWith":["envfriend","not-a-friend"]}' $B/api/trips/$TR
check "the friend sees it in their list" 200 -b "$EF" $B/api/trips
expect "listed" 'Christmas weekend'
check "the other friend doesn't" 200 -b "$FR" $B/api/trips
expect "not listed" 'Christmas weekend' absent
check "the friend can open it" 200 -b "$EF" $B/api/trips/$TR
expect "no friend list leaked" '"friends":\[\]'
check "the friend can fetch its photos" 302 -b "$EF" "$B/api/trips/photo?k=gp_gp-fake-cafe&i=0"
check "the friend can't add stops 403" 403 -b "$EF" -X POST "${J[@]}" -d "{\"placeId\":\"$GUIDE\",\"day\":\"2026-12-06\"}" $B/api/trips/$TR/stops
check "the friend can't edit the trip 403" 403 -b "$EF" -X PATCH "${J[@]}" -d '{"title":"x"}' $B/api/trips/$TR
check "a token from another person is refused" 400 -b "$EF" -X POST "${J[@]}" -d "{\"token\":\"$TOK\"}" $B/api/trips/$TR/suggestions
check "the friend searches" 200 -b "$EF" -X POST "${J[@]}" -d '{"q":"Fake Cafe"}' $B/api/trips/places/search
FTOK=$(jget .found[0].token)
check "the friend suggests a real place" 201 -b "$EF" -X POST "${J[@]}" -d "{\"token\":\"$FTOK\",\"note\":\"best cornetti\"}" $B/api/trips/$TR/suggestions
SG=$(jget .id)
check "the friend can't invent a suggestion" 400 -b "$EF" -X POST "${J[@]}" -d '{"name":"Invented","lat":45.4,"lng":9.1}' $B/api/trips/$TR/suggestions
check "she sees the suggestion" 200 -b "$SA" $B/api/trips/$TR
expect "with who suggested it" 'best cornetti'
check "she accepts it onto a day" 201 -b "$SA" -X POST "${J[@]}" -d '{"day":"2026-12-07","time":"09:00"}' $B/api/trips/$TR/suggestions/$SG
check "it is gone from the suggestions" 200 -b "$SA" $B/api/trips/$TR
expect "no suggestions left" '"suggestions":\[\]'
check "friend suggests again" 201 -b "$EF" -X POST "${J[@]}" -d "{\"token\":\"$FTOK\"}" $B/api/trips/$TR/suggestions
SG2=$(jget .id)
check "another friend can't drop it" 404 -b "$FR" -X DELETE $B/api/trips/$TR/suggestions/$SG2
check "she drops it" 200 -b "$SA" -X DELETE $B/api/trips/$TR/suggestions/$SG2
check "friend suggests once more" 201 -b "$EF" -X POST "${J[@]}" -d "{\"token\":\"$FTOK\"}" $B/api/trips/$TR/suggestions
check "removing the friend" 200 -b "$FR" -X DELETE $B/api/admin/friends/envfriend
check "they lose access" 401 -b "$EF" $B/api/trips/$TR
if grep -q "envfriend" "$ROOT/.data/tripSuggestions.json" 2>/dev/null; then failn=$((failn+1)); echo "FAIL their suggestions are gone"; else pass=$((pass+1)); echo "PASS their suggestions are gone"; fi
check "the trip no longer lists them" 200 -b "$SA" $B/api/trips/$TR
expect "not shared with them" '"sharedWith":\[\]'

echo "--- Jelly with the assistant off"
check "signed out can't see Jelly's plans 401" 401 $B/api/trips/$TR/jelly
check "a friend can't see Jelly's plans 403" 403 -b "$FR" $B/api/trips/$TR/jelly
check "a friend can't ask Jelly 403" 403 -b "$FR" -X POST "${J[@]}" -d '{"brief":"x"}' $B/api/trips/$TR/jelly
check "a friend can't apply a plan 403" 403 -b "$FR" -X POST "${J[@]}" -d '{"action":"apply"}' $B/api/trips/$TR/proposals/tp_nope
check "she sees Jelly is asleep" 200 -b "$SA" $B/api/trips/$TR/jelly
expect "not ready" '"ready":false'
check "asking Jelly needs the assistant 503" 503 -b "$SA" -X POST "${J[@]}" -d '{"brief":"food"}' $B/api/trips/$TR/jelly
check "an unknown plan 404" 404 -b "$SA" -X POST "${J[@]}" -d '{"action":"apply"}' $B/api/trips/$TR/proposals/tp_nope

echo "--- deleting"
check "delete a stop" 200 -b "$SA" -X DELETE $B/api/trips/$TR/stops/$S1
check "delete the trip" 200 -b "$SA" -X DELETE $B/api/trips/$TR
check "it's gone" 404 -b "$SA" $B/api/trips/$TR
if grep -q "$TR" "$ROOT/.data/tripStops.json" 2>/dev/null; then failn=$((failn+1)); echo "FAIL its stops are gone"; else pass=$((pass+1)); echo "PASS its stops are gone"; fi

echo; echo "passed=$pass failed=$failn"
[ "$failn" -eq 0 ]
