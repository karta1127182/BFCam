import CoreImage
import ImageIO
import UIKit
import Darwin
import ExpoModulesCore
import Foundation
import Network
import Vision

public final class BFCamRemoteCameraModule: Module {
  private let queue = DispatchQueue(label: "com.bfcam.remote-camera")
  private var session: RemoteCameraSession?
  private let client = URLSession(configuration: .ephemeral, delegate: NoRedirects(), delegateQueue: nil)

  public func definition() -> ModuleDefinition {
    Name("BFCamRemoteCamera")
    Events("onAutoShutterCancel")

    AsyncFunction("start") { (promise: Promise) in
      self.queue.async {
        do {
          guard self.session == nil else { throw RemoteCameraError.alreadyOpen }
          let session = try RemoteCameraSession(queue: self.queue) { [weak self] sessionId, action in
            self?.sendEvent("onAutoShutterCancel", ["sessionId": sessionId, "action": action])
          }
          self.session = session
          session.start { result in
            switch result {
            case .success(let pairing):
              promise.resolve(pairing)
            case .failure(let error):
              if self.session === session {
                self.session = nil
              }
              promise.reject("REMOTE_CAMERA_START", error.localizedDescription)
            }
          }
        } catch {
          promise.reject("REMOTE_CAMERA_START", error.localizedDescription)
        }
      }
    }

    AsyncFunction("stop") {
      self.stopSharing()
    }

    AsyncFunction("cameraHealth") { (promise: Promise) in
      DispatchQueue.main.async {
        let device = UIDevice.current
        let monitoring = device.isBatteryMonitoringEnabled
        device.isBatteryMonitoringEnabled = true
        let battery = Int((device.batteryLevel * 100).rounded())
        device.isBatteryMonitoringEnabled = monitoring
        let free = (try? FileManager.default.attributesOfFileSystem(forPath: NSHomeDirectory())[.systemFreeSize] as? NSNumber)?.doubleValue ?? -1
        promise.resolve(["battery": Double(battery), "free": free])
      }
    }

    AsyncFunction("cacheShot") { (sessionId: String, key: String, path: String, promise: Promise) in
      DispatchQueue.global(qos: .utility).async {
        let url = path.hasPrefix("file://") ? URL(string: path) : URL(fileURLWithPath: path)
        let options: [CFString: Any] = [kCGImageSourceCreateThumbnailFromImageAlways: true,
          kCGImageSourceCreateThumbnailWithTransform: true, kCGImageSourceThumbnailMaxPixelSize: 960]
        guard let url, url.isFileURL, let source = CGImageSourceCreateWithURL(url as CFURL, nil),
              let image = CGImageSourceCreateThumbnailAtIndex(source, 0, options as CFDictionary),
              let data = [0.65, 0.4, 0.2].lazy.compactMap({ UIImage(cgImage: image).jpegData(compressionQuality: CGFloat($0)) })
                .first(where: { $0.count <= 270000 }) else {
          promise.resolve(false)
          return
        }
        self.queue.async {
          guard let host = self.session, host.sessionId == sessionId else { promise.resolve(false); return }
          host.shots.append((key, data))
          if host.shots.count > 10 { host.shots.removeFirst() }
          promise.resolve(true)
        }
      }
    }

    AsyncFunction("hasRecentFrameRequest") { (promise: Promise) in
      self.queue.async {
        promise.resolve(self.session?.hasRecentFrameRequest() == true)
      }
    }

    AsyncFunction("updateFrame") { (jpeg: String?, guides: String, outline: String, cameraState: String, promise: Promise) in
      self.queue.async {
        promise.resolve(self.session?.updateFrame(jpeg, guides: guides, outline: outline, cameraState: cameraState))
      }
    }

    AsyncFunction("scanFrame") { (jpeg: String) -> String? in
      guard let data = Data(base64Encoded: jpeg) else { return nil }
      let request = VNDetectBarcodesRequest()
      request.symbologies = [.qr]
      try VNImageRequestHandler(data: data).perform([request])
      return request.results?.first?.payloadStringValue
    }

    AsyncFunction("requestRemote") { (pairing: String, action: String, promise: Promise) in
      guard var url = URLComponents(string: pairing), url.scheme == "bfcam-remote",
            let host = url.host, Self.isPrivateIPv4(host),
            let port = url.port, (1...65535).contains(port),
            url.user == nil, url.password == nil, url.query == nil, url.path == "/",
            let token = url.percentEncodedFragment,
            token.range(of: "^[A-Za-z0-9_-]{32}$", options: .regularExpression) != nil,
            action == "frame" || action.range(of: #"^recent/[0-9]{10,16}$"#, options: .regularExpression) != nil || isRemoteAction(action) else {
        promise.reject("REMOTE_REQUEST", "無效的配對網址或操作")
        return
      }
      url.scheme = "http"
      url.fragment = nil
      url.path = "/" + action
      guard let endpoint = url.url else {
        promise.reject("REMOTE_REQUEST", "無效的配對網址")
        return
      }
      var request = URLRequest(url: endpoint, cachePolicy: .reloadIgnoringLocalCacheData, timeoutInterval: 1.5)
      request.httpMethod = action == "frame" || action.hasPrefix("recent/") ? "GET" : "POST"
      request.setValue("Bearer " + token, forHTTPHeaderField: "Authorization")
      request.setValue("app", forHTTPHeaderField: "X-BFCam-Client")
      self.client.dataTask(with: request) { data, response, error in
        guard let response = response as? HTTPURLResponse, error == nil else {
          promise.reject("REMOTE_REQUEST", error?.localizedDescription ?? "無法連線")
          return
        }
        var result: [String: Any] = ["status": response.statusCode]
        if action == "frame" && [200, 204].contains(response.statusCode) {
          result["cameraState"] = response.value(forHTTPHeaderField: "X-BFCam-Camera-State")
        }
        if response.statusCode == 200 && (action == "frame" || action.hasPrefix("recent/")) {
          guard let data, (1...270_000).contains(data.count),
                response.mimeType == "image/jpeg" else {
            promise.reject("REMOTE_REQUEST", "無效的取景影格")
            return
          }
          result["jpeg"] = data.base64EncodedString()
          if let header = response.value(forHTTPHeaderField: "X-BFCam-Frame-Zoom"),
             let zoom = Double(header), zoom.isFinite, zoom > 0 {
            result["frameZoom"] = zoom
          }
          result["guides"] = response.value(forHTTPHeaderField: "X-BFCam-Guides")
          result["outline"] = response.value(forHTTPHeaderField: "X-BFCam-Outline")
        }
        promise.resolve(result)
      }.resume()
    }

    OnAppEntersBackground { self.stopSharing() }
    OnDestroy {
      self.stopSharing()
      self.client.invalidateAndCancel()
    }
  }

  private static func isPrivateIPv4(_ host: String) -> Bool {
    let parts = host.split(separator: ".", omittingEmptySubsequences: false).compactMap { UInt8($0) }
    guard parts.count == 4 else { return false }
    return parts[0] == 10 || (parts[0] == 172 && (16...31).contains(parts[1])) ||
      (parts[0] == 192 && parts[1] == 168)
  }

  private func stopSharing() {
    queue.async {
      self.session?.stop()
      self.session = nil
    }
  }
}

private let remoteActions: Set<String> = ["shutter", "auto-shutter-on", "auto-shutter-off", "video-start", "video-stop", "guides", "outline", "next-guide", "mirror-outline", "flip", "ultrawide", "telephoto", "flash", "smart", "opacity", "follow", "mirror-guide", "reset-outline", "rotate-left", "rotate-right", "delay", "smart-dismiss", "smart-back", "smart-retry"]

private func isCancelAction(_ action: String) -> Bool {
  action.range(of: #"^auto-shutter-off(?:/[a-z0-9]{8,40})?$"#, options: .regularExpression) != nil
}

private func isRemoteAction(_ action: String) -> Bool {
  action == "burst-stop" || action.range(of: #"^burst/(3|5|10)/[1235]$"#, options: .regularExpression) != nil ||
    remoteActions.contains(action) || isCancelAction(action) || action.range(
    of: #"^(?:(?:template|pose|scenario)/[a-z0-9-]{1,72}|recommend/[a-f0-9]{1,8}/[0-9]{1,2}|(?:filter|film)/[0-9]{1,3}|strength/[0-9]{1,3}|fill/[0-3]|lamp/[0-3]|zoom/[0-9]{1,3}(?:\.[0-9]{1,4})?|focus/[01](?:\.[0-9]{1,4})?/[01](?:\.[0-9]{1,4})?|placement/(?:[01](?:\.[0-9]{1,4})?/){2}[0-2](?:\.[0-9]{1,4})?)$"#,
    options: .regularExpression
  ) != nil
}

private final class NoRedirects: NSObject, URLSessionTaskDelegate {
  func urlSession(_ session: URLSession, task: URLSessionTask,
    willPerformHTTPRedirection response: HTTPURLResponse, newRequest request: URLRequest,
    completionHandler: @escaping (URLRequest?) -> Void) {
    completionHandler(nil)
  }
}

private enum RemoteCameraError: Error {
  case alreadyOpen, noWiFi, listenerUnavailable, invalidQRCode
}

private final class RemoteCameraSession {
  private let queue: DispatchQueue
  private let listener: NWListener
  private let address: String
  private let token: String
  private var frame: Data?
  private var guideData = "[]"
  private var outlineData = "null"
  private var cameraStateData = "{}"
  private var frameDeadline: DispatchTime?
  private var frameDemandUntil: DispatchTime?
  var shots: [(String, Data)] = []
  let sessionId = UUID().uuidString
  private let cancelShutter: (String, String) -> Void
  private var pendingCommand: (name: String, expiresAt: DispatchTime)?
  private var peers: [ObjectIdentifier: NWConnection] = [:]

  init(queue: DispatchQueue, cancelShutter: @escaping (String, String) -> Void) throws {
    self.queue = queue
    self.cancelShutter = cancelShutter
    address = try Self.wifiAddress()
    token = Data((0..<24).map { _ in UInt8.random(in: .min ... .max) })
      .base64EncodedString()
      .replacingOccurrences(of: "+", with: "-")
      .replacingOccurrences(of: "/", with: "_")
    let parameters = NWParameters.tcp
    parameters.requiredInterfaceType = .wifi
    parameters.requiredLocalEndpoint = .hostPort(host: NWEndpoint.Host(address), port: .any)
    listener = try NWListener(using: parameters)
  }

  func start(_ completion: @escaping (Result<[String: String], Error>) -> Void) {
    listener.stateUpdateHandler = { [weak self] state in
      guard let self else { return }
      switch state {
      case .ready:
        do {
          guard let port = self.listener.port else { throw RemoteCameraError.listenerUnavailable }
          let url = "bfcam-remote://\(self.address):\(port.rawValue)/#\(self.token)"
          let qr = try Self.qrPNG(for: url)
          completion(.success(["url": url, "id": self.sessionId, "qrImage": qr]))
        } catch {
          self.stop()
          completion(.failure(error))
        }
      case .failed(let error):
        self.stop()
        completion(.failure(error))
      case .cancelled:
        completion(.failure(RemoteCameraError.listenerUnavailable))
      default:
        return
      }
      self.listener.stateUpdateHandler = nil
    }
    listener.newConnectionHandler = { [weak self] connection in
      guard let self, self.peers.count < 8 else {
        connection.cancel()
        return
      }
      let id = ObjectIdentifier(connection)
      self.peers[id] = connection
      connection.start(queue: self.queue)
      self.queue.asyncAfter(deadline: .now() + 3) { [weak self] in self?.close(id) }
      self.readHeaders(from: connection, id: id, buffer: Data())
    }
    listener.start(queue: queue)
  }

  func stop() {
    listener.cancel()
    for connection in peers.values { connection.cancel() }
    peers.removeAll()
    frame = nil
    frameDeadline = nil
    frameDemandUntil = nil
    pendingCommand = nil
  }

  func hasRecentFrameRequest() -> Bool {
    frameDemandUntil.map { $0 > .now() } ?? false
  }

  func updateFrame(_ jpeg: String?, guides: String, outline: String, cameraState: String) -> String? {
    guideData = Self.safeHeader(guides, fallback: "[]")
    outlineData = Self.safeHeader(outline, fallback: "null")
    cameraStateData = Self.safeHeader(cameraState, fallback: "{}")
    if let jpeg, jpeg.utf8.count <= 350_000, let decoded = Data(base64Encoded: jpeg) {
      frame = decoded
      frameDeadline = .now() + .seconds(1)
    }
    defer { pendingCommand = nil }
    guard let pendingCommand, pendingCommand.expiresAt > .now() else { return nil }
    return pendingCommand.name
  }

  private func readHeaders(from connection: NWConnection, id: ObjectIdentifier, buffer: Data) {
    connection.receive(minimumIncompleteLength: 1, maximumLength: 4096) { [weak self] data, _, ended, error in
      guard let self, self.peers[id] != nil else { return }
      var received = buffer
      if let data { received.append(data) }
      guard received.count <= 8192, error == nil else {
        self.close(id)
        return
      }
      if let boundary = received.range(of: Data("\r\n\r\n".utf8)),
         let headers = String(data: received[..<boundary.lowerBound], encoding: .utf8) {
        self.respond(to: headers, on: connection, id: id)
      } else if ended {
        self.close(id)
      } else {
        self.readHeaders(from: connection, id: id, buffer: received)
      }
    }
  }

  private func respond(to headers: String, on connection: NWConnection, id: ObjectIdentifier) {
    let lines = headers.components(separatedBy: "\r\n")
    let route = lines.first?.split(separator: " ").prefix(2).joined(separator: " ")
    var requestHeaders: [String: String] = [:]
    for line in lines.dropFirst() {
      let header = line.split(separator: ":", maxSplits: 1)
      if header.count == 2 {
        requestHeaders[header[0].lowercased()] = header[1].trimmingCharacters(in: .whitespaces)
      }
    }
    let authorized = requestHeaders["authorization"] == "Bearer \(token)" &&
      requestHeaders["x-bfcam-client"] == "app"

    let status: String
    var type = "text/plain"
    var body = Data()
    switch route {
    case _ where !authorized:
      status = "403 Forbidden"
    case let route? where route.hasPrefix("GET /recent/"):
      let photo = shots.first { $0.0 == String(route.dropFirst(12)) }
      status = photo == nil ? "404 Not Found" : "200 OK"
      type = "image/jpeg"
      body = photo?.1 ?? Data()
    case "GET /frame":
      frameDemandUntil = .now() + .milliseconds(1500)
      let currentFrame = frameDeadline.map { $0 > .now() } == true ? frame : nil
      status = currentFrame == nil ? "204 No Content" : "200 OK"
      type = "image/jpeg"
      body = currentFrame ?? Data()
    case "POST /burst-stop":
      if pendingCommand?.name.hasPrefix("burst/") == true { pendingCommand = nil }
      cancelShutter(sessionId, "burst-stop")
      status = "202 Accepted"
    case let route? where route.hasPrefix("POST /") && isCancelAction(String(route.dropFirst(6))):
      if pendingCommand?.name == "auto-shutter-on" { pendingCommand = nil }
      cancelShutter(sessionId, String(route.dropFirst(6)))
      status = "202 Accepted"
    case let route? where route.hasPrefix("POST /") && isRemoteAction(String(route.dropFirst(6))):
      if pendingCommand.map({ $0.expiresAt > .now() }) != true {
        pendingCommand = (String(route.dropFirst(6)), .now() + .milliseconds(1500))
        status = "202 Accepted"
      } else {
        status = "409 Conflict"
      }
    default:
      status = "404 Not Found"
    }
    let guideHeader = route == "GET /frame" && authorized ? "X-BFCam-Guides: \(guideData)\r\nX-BFCam-Outline: \(outlineData)\r\nX-BFCam-Camera-State: \(cameraStateData)\r\n" : ""
    let header = "HTTP/1.1 \(status)\r\nContent-Type: \(type)\r\nContent-Length: \(body.count)\r\n" +
      "Cache-Control: no-store\r\nReferrer-Policy: no-referrer\r\nX-Content-Type-Options: nosniff\r\n\(guideHeader)Connection: close\r\n\r\n"
    connection.send(content: Data(header.utf8) + body, completion: .contentProcessed { [weak self] _ in
      self?.close(id)
    })
  }

  private func close(_ id: ObjectIdentifier) {
    peers.removeValue(forKey: id)?.cancel()
  }

  private static func safeHeader(_ value: String, fallback: String) -> String {
    value.utf8.count <= 8192 && value.utf8.allSatisfy { (32...126).contains($0) } ? value : fallback
  }

  private static func wifiAddress() throws -> String {
    var interfaces: UnsafeMutablePointer<ifaddrs>?
    guard getifaddrs(&interfaces) == 0, let interfaces else { throw RemoteCameraError.noWiFi }
    defer { freeifaddrs(interfaces) }
    var current: UnsafeMutablePointer<ifaddrs>? = interfaces
    while let entry = current {
      let interface = entry.pointee
      current = interface.ifa_next
      guard String(cString: interface.ifa_name) == "en0",
            let address = interface.ifa_addr, Int32(address.pointee.sa_family) == AF_INET else { continue }
      var host = [CChar](repeating: 0, count: Int(NI_MAXHOST))
      if getnameinfo(address, socklen_t(address.pointee.sa_len), &host, socklen_t(host.count), nil, 0, NI_NUMERICHOST) == 0 {
        return String(cString: host)
      }
    }
    throw RemoteCameraError.noWiFi
  }

  private static func qrPNG(for url: String) throws -> String {
    guard let filter = CIFilter(name: "CIQRCodeGenerator") else { throw RemoteCameraError.invalidQRCode }
    filter.setValue(Data(url.utf8), forKey: "inputMessage")
    guard let output = filter.outputImage else { throw RemoteCameraError.invalidQRCode }
    let scaled = output.transformed(by: CGAffineTransform(scaleX: 6, y: 6))
    guard let png = CIContext().pngRepresentation(of: scaled, format: .RGBA8,
          colorSpace: CGColorSpaceCreateDeviceRGB()) else { throw RemoteCameraError.invalidQRCode }
    return "data:image/png;base64," + png.base64EncodedString()
  }
}
