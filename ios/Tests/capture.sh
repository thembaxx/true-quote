#!/usr/bin/env bash
set -euo pipefail
family=$1
swiftc ios/Tests/Appearance.swift -o "$RUNNER_TEMP/check-appearance"
mkdir -p captures
xcrun simctl list devices available -j > "$RUNNER_TEMP/devices.json"
udid=$(jq -er --arg family "$family" '[.devices | to_entries[] | select(.key | contains("iOS-26-")) | .value[] | select(.name | startswith($family))][0].udid' "$RUNNER_TEMP/devices.json")
trap 'xcrun simctl shutdown "$udid" || true' EXIT
xcrun simctl bootstatus "$udid" -b
app="$RUNNER_TEMP/qd/Build/Products/Debug-iphonesimulator/QuoteDesk.app"
cp "$RUNNER_TEMP"/samples/*.json "$app/"
xcrun simctl install "$udid" "$app"
container=$(xcrun simctl get_app_container "$udid" app.quotedesk.ios data)
for screen in home medical insurance credit shelf terms annual source; do
  marker="$container/Documents/$screen.ready"
  xcrun simctl ui "$udid" appearance light
  SIMCTL_CHILD_QD_SCREEN="$screen" xcrun simctl launch --terminate-running-process "$udid" app.quotedesk.ios
  for attempt in {1..90}; do
    if [[ -f "$marker" ]]; then break; fi
    sleep 1
  done
  if [[ ! -f "$marker" ]]; then
    echo "::error::Could not load verified $screen on $family"
    exit 1
  fi
  for appearance in light dark; do
    file="captures/$family-$screen-$appearance.png"
    for attempt in {1..5}; do
      xcrun simctl ui "$udid" appearance "$appearance"
      sleep 4
      xcrun simctl io "$udid" screenshot "$file"
      if "$RUNNER_TEMP/check-appearance" "$file" "$appearance"; then break; fi
      if [[ $attempt == 5 ]]; then
        echo "::error::Wrong appearance in $file"
        exit 1
      fi
    done
  done
done
