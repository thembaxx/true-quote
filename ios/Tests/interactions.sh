#!/usr/bin/env bash
set -euo pipefail
family=$1
root="$RUNNER_TEMP/interaction"
mkdir -p "$root"
cp -R ios "$root/"
cp "$RUNNER_TEMP"/samples/*.json "$root/ios/QuoteDesk/"
xcrun simctl list devices available -j > "$root/devices.json"
runtime=$(jq -er '.devices | keys | map(select(contains("iOS-26-"))) | last' "$root/devices.json")
case "$family" in
  iPhone) model=com.apple.CoreSimulator.SimDeviceType.iPhone-SE-3rd-generation ;;
  iPad) model=$(jq -er --arg runtime "$runtime" '.devices[$runtime] | map(select(.name | startswith("iPad"))) | sort_by(.name | contains("mini") | not) | first.deviceTypeIdentifier' "$root/devices.json") ;;
  *) exit 2 ;;
esac
echo "Testing $model on $runtime"
udid=$(xcrun simctl create "QuoteDesk $family" "$model" "$runtime")
cleanup() {
  xcrun simctl shutdown "$udid" || true
  xcrun simctl delete "$udid"
}
trap cleanup EXIT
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
