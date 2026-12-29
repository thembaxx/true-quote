import AppKit

// A simulator may still show the previous frame after simctl ui returns.
// Sample the page interior, excluding status and navigation bars.
let file = URL(fileURLWithPath: CommandLine.arguments[1])
let bitmap = NSBitmapImageRep(data: try Data(contentsOf: file))!
var bright = 0
for x in 1...9 {
  for y in 2...8 {
    let color = bitmap.colorAt(x: bitmap.pixelsWide * x / 10, y: bitmap.pixelsHigh * y / 10)!
    if color.usingColorSpace(.sRGB)!.brightnessComponent > 0.6 { bright += 1 }
  }
}
let light = CommandLine.arguments[2] == "light"
if light ? bright < 40 : bright > 23 { exit(1) }
