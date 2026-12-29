// Produce a high-contrast, locally generated QR with a white quiet zone.
import CoreImage
import Foundation

guard CommandLine.arguments.count == 3,
      let qr = CIFilter(name: "CIQRCodeGenerator", parameters: [
        "inputMessage": Data(CommandLine.arguments[1].utf8),
        "inputCorrectionLevel": "Q",
      ])?.outputImage
else { exit(1) }

let white = CIImage(color: .white).cropped(to: qr.extent.insetBy(dx: -4, dy: -4))
let padded = qr.composited(over: white)
let scale = floor(840 / padded.extent.width)
let output = padded.transformed(by: CGAffineTransform(scaleX: scale, y: scale))
try CIContext(options: [.useSoftwareRenderer: true]).writePNGRepresentation(
    of: output, to: URL(fileURLWithPath: CommandLine.arguments[2]),
    format: .RGBA8, colorSpace: CGColorSpaceCreateDeviceRGB()
)
