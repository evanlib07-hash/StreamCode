import AppKit

let outputDirectory = URL(fileURLWithPath: CommandLine.arguments[1], isDirectory: true)
let size = NSSize(width: 510, height: 270)

for scale in [1, 2] {
    let bitmap = NSBitmapImageRep(
        bitmapDataPlanes: nil,
        pixelsWide: Int(size.width) * scale,
        pixelsHigh: Int(size.height) * scale,
        bitsPerSample: 8,
        samplesPerPixel: 4,
        hasAlpha: true,
        isPlanar: false,
        colorSpaceName: .deviceRGB,
        bytesPerRow: 0,
        bitsPerPixel: 0
    )!
    bitmap.size = size

    NSGraphicsContext.saveGraphicsState()
    NSGraphicsContext.current = NSGraphicsContext(bitmapImageRep: bitmap)
    NSColor(srgbRed: 0.95, green: 0.97, blue: 0.94, alpha: 1).setFill()
    NSBezierPath(rect: NSRect(origin: .zero, size: size)).fill()

    let instruction = NSAttributedString(
        string: "Drag Stream Code to Applications",
        attributes: [
            .font: NSFont.systemFont(ofSize: 20, weight: .semibold),
            .foregroundColor: NSColor(srgbRed: 0.11, green: 0.20, blue: 0.12, alpha: 1)
        ]
    )
    instruction.draw(at: NSPoint(x: (size.width - instruction.size().width) / 2, y: 211))

    let arrow = NSBezierPath()
    arrow.move(to: NSPoint(x: 226, y: 125))
    arrow.line(to: NSPoint(x: 282, y: 125))
    arrow.move(to: NSPoint(x: 266, y: 140))
    arrow.line(to: NSPoint(x: 282, y: 125))
    arrow.line(to: NSPoint(x: 266, y: 110))
    arrow.lineCapStyle = .round
    arrow.lineJoinStyle = .round
    arrow.lineWidth = 4
    NSColor(srgbRed: 0.28, green: 0.44, blue: 0.30, alpha: 1).setStroke()
    arrow.stroke()
    NSGraphicsContext.restoreGraphicsState()

    let name = scale == 1 ? "installer.png" : "installer@2x.png"
    try bitmap.representation(using: .png, properties: [:])!.write(to: outputDirectory.appendingPathComponent(name))
}
