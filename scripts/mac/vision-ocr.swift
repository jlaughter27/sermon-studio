// Reads the text in images with macOS's built-in Vision framework (no download, no network).
// Usage: vision-ocr <image> [<image> …]  →  one JSON object per line: {"file": "...", "text": "..."}
import Foundation
import Vision

for path in CommandLine.arguments.dropFirst() {
    let url = URL(fileURLWithPath: path)
    var lines: [String] = []
    let request = VNRecognizeTextRequest { request, _ in
        let observations = (request.results as? [VNRecognizedTextObservation]) ?? []
        // Top to bottom, then left to right, so the text comes out in reading order.
        let sorted = observations.sorted {
            abs($0.boundingBox.midY - $1.boundingBox.midY) > 0.02 ? $0.boundingBox.midY > $1.boundingBox.midY : $0.boundingBox.minX < $1.boundingBox.minX
        }
        lines = sorted.compactMap { $0.topCandidates(1).first?.string }
    }
    request.recognitionLevel = .accurate
    request.usesLanguageCorrection = true
    request.minimumTextHeight = 0.015
    let handler = VNImageRequestHandler(url: url, options: [:])
    var text = ""
    do {
        try handler.perform([request])
        text = lines.joined(separator: " ")
    } catch {
        text = ""
    }
    let record: [String: String] = ["file": path, "text": text]
    if let data = try? JSONSerialization.data(withJSONObject: record), let json = String(data: data, encoding: .utf8) {
        print(json)
    }
}
