// Draws the 1024x1024 app icon PNG: brand gradient squircle, building symbol, sparkles.
import AppKit

let size: CGFloat = 1024
let image = NSImage(size: NSSize(width: size, height: size))
image.lockFocus()
let inset: CGFloat = 100  // macOS icon grid: artwork inside the outer margin
let rect = NSRect(x: inset, y: inset, width: size - 2 * inset, height: size - 2 * inset)
let path = NSBezierPath(roundedRect: rect, xRadius: 185, yRadius: 185)
NSGradient(colors: [NSColor(red: 0.36, green: 0.33, blue: 0.98, alpha: 1),
                    NSColor(red: 0.66, green: 0.29, blue: 0.95, alpha: 1),
                    NSColor(red: 0.95, green: 0.33, blue: 0.62, alpha: 1)])!.draw(in: path, angle: -45)
func symbol(_ name: String, _ pt: CGFloat, _ center: NSPoint) {
    let cfg = NSImage.SymbolConfiguration(pointSize: pt, weight: .semibold).applying(.init(paletteColors: [.white]))
    guard let s = NSImage(systemSymbolName: name, accessibilityDescription: nil)?.withSymbolConfiguration(cfg) else { return }
    s.draw(in: NSRect(x: center.x - s.size.width / 2, y: center.y - s.size.height / 2, width: s.size.width, height: s.size.height))
}
symbol("building.2.fill", 360, NSPoint(x: size / 2, y: size / 2 - 30))
symbol("sparkles", 190, NSPoint(x: size / 2 + 230, y: size / 2 + 235))
image.unlockFocus()
let rep = NSBitmapImageRep(data: image.tiffRepresentation!)!
try! rep.representation(using: .png, properties: [:])!.write(to: URL(fileURLWithPath: CommandLine.arguments[1]))
