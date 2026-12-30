#!/usr/bin/env bash
set -euo pipefail
family=$1
root="$RUNNER_TEMP/interaction"
mkdir -p "$root"
cp -R ios "$root/"
cp "$RUNNER_TEMP"/samples/*.json "$root/ios/QuoteDesk/"
xcrun simctl list devices available -j > "$root/devices.json"
udid=$(jq -er --arg family "$family" '[.devices | to_entries[] | select(.key | contains("iOS-26-")) | .value[] | select(.name | startswith($family))] | sort_by(if (.name | contains("mini")) then 0 elif (.name | contains("SE")) then 1 elif (.name | contains("Pro Max")) then 3 else 2 end) | .[0].udid' "$root/devices.json")
if [[ $family == iPhone ]]; then
  runtime=$(jq -er --arg id "$udid" '.devices | to_entries[] | select(any(.value[]; .udid == $id)) | .key' "$root/devices.json")
  udid=$(xcrun simctl create "QuoteDesk Compact" com.apple.CoreSimulator.SimDeviceType.iPhone-SE-3rd-generation "$runtime")
fi
trap 'xcrun simctl shutdown "$udid" || true' EXIT
xcrun simctl list devices | grep "$udid"
args=(-project "$root/ios/QuoteDesk.xcodeproj" -scheme ComparisonTests
  -destination "platform=iOS Simulator,id=$udid" -derivedDataPath "$root/build"
  -parallel-testing-enabled NO -configuration Debug SWIFT_ACTIVE_COMPILATION_CONDITIONS=QD_VISUAL_REVIEW)
xcodebuild "${args[@]}" build-for-testing
xcrun simctl bootstatus "$udid" -b
if [[ $family == iPad ]]; then
  selection=(-only-testing:QuoteDeskUITests/ComparisonTests/testLandscape
    -only-testing:QuoteDeskUITests/ComparisonTests/testNarrowWindow)
else
  selection=(-skip-testing:QuoteDeskUITests/ComparisonTests/testLandscape
    -skip-testing:QuoteDeskUITests/ComparisonTests/testNarrowWindow)
fi
xcrun simctl ui "$udid" increase_contrast enabled
xcodebuild "${args[@]}" "${selection[@]}" -resultBundlePath "$root/Results.xcresult" test-without-building
