// Lifts the main subject out of a photo with macOS's built-in Vision framework (no download).
// Usage: vision-cutout <input image> <output.png>   →  PNG with a transparent background.
import CoreImage
import CoreImage.CIFilterBuiltins
import Foundation
import Vision

let args = CommandLine.arguments
guard args.count == 3 else {
    FileHandle.standardError.write("usage: vision-cutout <input> <output.png>\n".data(using: .utf8)!)
    exit(2)
}
let input = URL(fileURLWithPath: args[1])
let output = URL(fileURLWithPath: args[2])
guard let image = CIImage(contentsOf: input) else {
    FileHandle.standardError.write("could not read \(args[1])\n".data(using: .utf8)!)
    exit(1)
}
let request = VNGenerateForegroundInstanceMaskRequest()
let handler = VNImageRequestHandler(ciImage: image, options: [:])
do {
    try handler.perform([request])
    guard let result = request.results?.first, !result.allInstances.isEmpty else {
        FileHandle.standardError.write("no clear subject found\n".data(using: .utf8)!)
        exit(3)
    }
    let mask = try result.generateScaledMaskForImage(forInstances: result.allInstances, from: handler)
    let blend = CIFilter.blendWithMask()
    blend.inputImage = image
    blend.backgroundImage = CIImage.empty()
    blend.maskImage = CIImage(cvPixelBuffer: mask)
    guard let out = blend.outputImage else { exit(1) }
    let context = CIContext()
    try context.writePNGRepresentation(of: out, to: output, format: .RGBA8, colorSpace: CGColorSpace(name: CGColorSpace.sRGB)!)
    print(output.path)
} catch {
    FileHandle.standardError.write("cutout failed: \(error)\n".data(using: .utf8)!)
    exit(1)
}
