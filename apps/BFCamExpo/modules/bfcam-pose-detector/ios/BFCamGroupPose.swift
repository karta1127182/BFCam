import Foundation
import ImageIO
import Vision

enum BFCamGroupPose {
  private static let joints: [(String, VNHumanBodyPoseObservation.JointName)] = [
    ("nose", .nose),
    ("leftShoulder", .leftShoulder), ("rightShoulder", .rightShoulder),
    ("leftElbow", .leftElbow), ("rightElbow", .rightElbow),
    ("leftWrist", .leftWrist), ("rightWrist", .rightWrist),
    ("leftHip", .leftHip), ("rightHip", .rightHip),
    ("leftKnee", .leftKnee), ("rightKnee", .rightKnee),
    ("leftAnkle", .leftAnkle), ("rightAnkle", .rightAnkle)
  ]

  static func detect(_ uri: String) throws -> [String: Any] {
    let url = URL(string: uri).flatMap { $0.isFileURL ? $0 : nil } ?? URL(fileURLWithPath: uri)
    guard let source = CGImageSourceCreateWithURL(url as CFURL, nil),
          let image = CGImageSourceCreateImageAtIndex(source, 0, nil) else {
      throw CocoaError(.fileReadCorruptFile)
    }
    let metadata = CGImageSourceCopyPropertiesAtIndex(source, 0, nil) as? [CFString: Any]
    let rawOrientation = (metadata?[kCGImagePropertyOrientation] as? NSNumber)?.uint32Value ?? 1
    let orientation = CGImagePropertyOrientation(rawValue: rawOrientation) ?? .up
    let rotated = [.left, .right, .leftMirrored, .rightMirrored].contains(orientation)
    let width = rotated ? image.height : image.width
    let height = rotated ? image.width : image.height

    let request = VNDetectHumanBodyPoseRequest()
    try VNImageRequestHandler(cgImage: image, orientation: orientation).perform([request])
    let people = (request.results ?? []).compactMap { observation -> [[String: Any]]? in
      let landmarks = joints.compactMap { name, joint -> [String: Any]? in
        guard let point = try? observation.recognizedPoint(joint), point.confidence > 0 else {
          return nil
        }
        return [
          "name": name,
          "x": point.location.x * CGFloat(width),
          "y": (1 - point.location.y) * CGFloat(height),
          "z": 0,
          "confidence": Double(point.confidence)
        ]
      }
      return landmarks.isEmpty ? nil : landmarks
    }
    return ["width": width, "height": height, "people": people]
  }
}
