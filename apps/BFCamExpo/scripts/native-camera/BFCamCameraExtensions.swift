import Vision
import CoreImage
import CoreMedia
import CoreVideo
import QuartzCore
import AVFoundation
import Foundation
import Metal
import UIKit
import ExpoModulesCore

extension CameraView {
  func bfcamCapabilities() -> [String: Any] {
    guard let device = session.inputs.compactMap({ $0 as? AVCaptureDeviceInput }).first?.device else { return [:] }
    let devices = AVCaptureDevice.DiscoverySession(deviceTypes: [.builtInWideAngleCamera, .builtInUltraWideCamera, .builtInTelephotoCamera], mediaType: .video, position: device.position).devices
    let main = devices.first { $0.deviceType == .builtInWideAngleCamera }
    let ultra = devices.first { $0.deviceType == .builtInUltraWideCamera }
    let tele = devices.first { $0.deviceType == .builtInTelephotoCamera }
    // Match Expo’s wide-lens starting point on virtual cameras. Use FOV for physical lenses.
    let radians = Double.pi / 360
    var factor = main.map { tan(Double($0.activeFormat.videoFieldOfView) * radians) / tan(Double(device.activeFormat.videoFieldOfView) * radians) } ?? 1
    if device.constituentDevices.contains(where: { $0.deviceType == .builtInUltraWideCamera }),
       let wideZoom = device.virtualDeviceSwitchOverVideoZoomFactors.first?.doubleValue, wideZoom > 0 {
      factor = 1 / wideZoom
    }
    var result: [String: Any] = ["previewFrames": true, "minimumExposure": Double(device.minExposureTargetBias), "maximumExposure": Double(device.maxExposureTargetBias), "minimum": Double(device.minAvailableVideoZoomFactor), "maximum": Double(device.maxAvailableVideoZoomFactor), "displayFactor": factor, "hasFlash": device.hasFlash, "hasTorch": device.hasTorch, "focusSupported": device.isFocusPointOfInterestSupported && device.isFocusModeSupported(.autoFocus)]
    result["mainLens"] = main?.deviceType.rawValue
    result["ultraWideLens"] = ultra?.deviceType.rawValue
    result["telephotoLens"] = tele?.deviceType.rawValue
    result["telephotoActive"] = device.deviceType == .builtInTelephotoCamera
    return result
  }

  func bfcamFocus(x: Double, y: Double, promise: Promise, locked: Bool = false) {
    guard x.isFinite, y.isFinite else { promise.resolve(false); return }
    let point = previewLayer.captureDevicePointConverted(fromLayerPoint: CGPoint(x: CGFloat(max(0, min(1, x))) * bounds.width, y: CGFloat(max(0, min(1, y))) * bounds.height))
    sessionQueue.async { [weak self] in
      guard let self, let device = self.session.inputs.compactMap({ $0 as? AVCaptureDeviceInput }).first?.device,
        device.isFocusPointOfInterestSupported, device.isFocusModeSupported(.autoFocus) else { promise.resolve(false); return }
      do {
        try device.lockForConfiguration()
        defer { device.unlockForConfiguration() }
        device.focusPointOfInterest = point
        device.focusMode = locked ? .autoFocus : (device.isFocusModeSupported(.continuousAutoFocus) ? .continuousAutoFocus : .autoFocus)
        if device.isExposurePointOfInterestSupported && device.isExposureModeSupported(.continuousAutoExposure) {
          device.exposurePointOfInterest = point
          device.exposureMode = locked && device.isExposureModeSupported(.autoExpose) ? .autoExpose : .continuousAutoExposure
        }
        device.isSubjectAreaChangeMonitoringEnabled = !locked
        promise.resolve(true)
      } catch { promise.reject(Exception(name: "BFCAM_FOCUS_FAILED", description: "無法對焦，請再點一次。", code: "BFCAM_FOCUS_FAILED").causedBy(error)) }
    }
  }

  func bfcamZoom(_ ratio: Double, promise: Promise) {
    sessionQueue.async { [weak self] in
      guard let self, ratio.isFinite, let device = self.session.inputs.compactMap({ $0 as? AVCaptureDeviceInput }).first?.device else { promise.resolve(false); return }
      do {
        try device.lockForConfiguration()
        defer { device.unlockForConfiguration() }
        let next = max(device.minAvailableVideoZoomFactor, min(device.maxAvailableVideoZoomFactor, CGFloat(ratio)))
        if abs(device.videoZoomFactor - next) > 0.001 {
          device.videoZoomFactor = next
          self.bfcamFrames?.invalidateGeometry()
        }
        promise.resolve(true)
      } catch { promise.reject(Exception(name: "BFCAM_ZOOM_FAILED", description: "無法調整倍率。", code: "BFCAM_ZOOM_FAILED").causedBy(error)) }
    }
  }
  func bfcamTorch(_ level: Double, promise: Promise) {
    sessionQueue.async { [weak self] in
      guard let self, level.isFinite, (0...1).contains(level),
            let device = self.session.inputs.compactMap({ $0 as? AVCaptureDeviceInput }).first?.device,
            device.position == .back, device.hasTorch else { promise.resolve(false); return }
      do {
        try device.lockForConfiguration()
        defer { device.unlockForConfiguration() }
        if level == 0 {
          device.torchMode = .off
        } else {
          guard self.session.isRunning, device.isTorchAvailable else { promise.resolve(false); return }
          try device.setTorchModeOn(level: Float(level))
        }
        promise.resolve(true)
      } catch { promise.resolve(false) }
    }
  }

  func bfcamExposure(_ ev: Double, promise: Promise) {
    sessionQueue.async { [weak self] in
      guard let self, ev.isFinite, let device = self.session.inputs.compactMap({ $0 as? AVCaptureDeviceInput }).first?.device else { promise.resolve(false); return }
      do {
        try device.lockForConfiguration(); defer { device.unlockForConfiguration() }
        device.setExposureTargetBias(max(device.minExposureTargetBias, min(device.maxExposureTargetBias, Float(ev)))) { _ in promise.resolve(true) }
      } catch { promise.reject(Exception(name: "BFCAM_EXPOSURE_FAILED", description: "無法調整曝光", code: "BFCAM_EXPOSURE_FAILED").causedBy(error)) }
    }
  }

  // Called on sessionQueue. Filters and composition analysis share one video output.
  private func bfcamPreviewFrames(aspect: CGFloat, orientation: AVCaptureVideoOrientation) -> BFCamPreviewFrames? {
    guard let session, session.isRunning else { return nil }
    if let frames = bfcamFrames, session.outputs.contains(frames.output) {
      frames.updateGeometry(aspect: aspect, orientation: orientation)
      return frames
    }

    let frames = BFCamPreviewFrames()
    session.beginConfiguration()
    defer { session.commitConfiguration() }
    guard session.canAddOutput(frames.output) else { return nil }
    session.addOutput(frames.output)
    if let connection = frames.output.connection(with: .video) {
      if connection.isVideoMirroringSupported {
        connection.automaticallyAdjustsVideoMirroring = false
        connection.isVideoMirrored = presetCamera == .front
      }
    }
    frames.updateGeometry(aspect: aspect, orientation: orientation)
    bfcamFrames = frames
    return frames
  }

  func bfcamLighting(_ active: Bool, faces: [Double]?, promise: Promise) {
    let aspect = bounds.width / max(1, bounds.height)
    let orientation = ExpoCameraUtils.videoOrientation(for: deviceOrientation)
    sessionQueue.async { [weak self] in
      let frames = active ? self?.bfcamPreviewFrames(aspect: aspect, orientation: orientation) : self?.bfcamFrames
      promise.resolve(frames?.pollLighting(active, faces: faces))
    }
  }

  func bfcamUpdatePreviewGeometry() {
    guard bounds.width > 0, bounds.height > 0 else { return }
    let aspect = bounds.width / bounds.height
    let orientation = ExpoCameraUtils.videoOrientation(for: deviceOrientation)
    sessionQueue.async { [weak self] in
      self?.bfcamFrames?.updateGeometry(aspect: aspect, orientation: orientation)
    }
  }

  func bfcamPreview(_ promise: Promise, remote: Bool = false, includeAge: Bool = false) {
    let aspect = bounds.width / max(1, bounds.height)
    let orientation = ExpoCameraUtils.videoOrientation(for: deviceOrientation)
    sessionQueue.async { [weak self] in
      guard let self, let session = self.session, session.isRunning else { promise.resolve(nil); return }
      guard let frames = self.bfcamPreviewFrames(aspect: aspect, orientation: orientation) else {
        promise.reject("BFCAM_PREVIEW_UNAVAILABLE", "此鏡頭無法同時提供分析預覽")
        return
      }
      frames.setSampling(true, remote: remote)
      frames.output.connection(with: .video)?.isEnabled = true
      do {
        guard let snapshot = try frames.snapshot(maxAge: includeAge ? 0.5 : 2) else {
          promise.resolve(nil)
          return
        }
        if includeAge {
          promise.resolve(["uri": snapshot.path, "ageMs": snapshot.ageMs, "captureId": snapshot.captureId] as [String: Any])
        } else {
          promise.resolve(snapshot.path)
        }
      }
      catch { promise.reject("BFCAM_PREVIEW_FAILED", error.localizedDescription) }
    }
  }

  func bfcamSetPreviewFilter(_ matrix: [Double], promise: Promise) {
    DispatchQueue.main.async { [weak self] in
      guard let self else { promise.resolve(false); return }
      if matrix.isEmpty {
        self.bfcamFilterView?.isHidden = true
        self.bfcamFilterView?.reset()
        self.sessionQueue.async { [weak self] in
          self?.bfcamFrames?.setFilterView(nil)
          promise.resolve(true)
        }
        return
      }
      guard matrix.count == 20, matrix.allSatisfy({ $0.isFinite }),
        let renderer = self.bfcamFilterView ?? BFCamFilterView(cameraBounds: self.bounds) else {
        promise.resolve(false)
        return
      }
      if self.bfcamFilterView == nil {
        self.bfcamFilterView = renderer
        self.addSubview(renderer)
      }
      let revision = renderer.updateMatrix(matrix)
      renderer.frame = self.bounds
      renderer.isHidden = false
      let aspect = self.bounds.width / max(1, self.bounds.height)
      let orientation = ExpoCameraUtils.videoOrientation(for: self.deviceOrientation)
      self.sessionQueue.async { [weak self] in
        guard let self, let frames = self.bfcamPreviewFrames(aspect: aspect, orientation: orientation) else {
          promise.resolve(false)
          return
        }
        frames.setFilterView(renderer)
        frames.output.connection(with: .video)?.isEnabled = true
        DispatchQueue.main.async { renderer.whenPresented(revision) { promise.resolve($0) } }
      }
    }
  }

  func bfcamDisposePreview() {
    bfcamFilterView?.removeFromSuperview()
    bfcamFilterView = nil
    sessionQueue.async {
      self.bfcamFrames?.output.setSampleBufferDelegate(nil,queue:nil)
      self.bfcamFrames=nil
    }
  }
  func bfcamStopPreview() {
    sessionQueue.async { [weak self] in
      guard let self, let frames=self.bfcamFrames else {return}
      frames.setSampling(false)
      // Leave the shared output enabled while it renders a live filter.
      if !frames.hasFilter && !frames.hasLighting { frames.output.connection(with: .video)?.isEnabled = false }
    }
  }

}

// Analysis retains a downsampled JPEG. The renderer keeps at most one pending frame.
final class BFCamPreviewFrames: NSObject, AVCaptureVideoDataOutputSampleBufferDelegate {
  let output=AVCaptureVideoDataOutput()
  private var aspect: CGFloat = 0
  private var orientation: AVCaptureVideoOrientation?
  private var geometryRevision = 0
  private var geometryChangedAt: CFTimeInterval = 0
  private let context=CIContext(options:[.cacheIntermediates:false])
  private let lock=NSLock()
  private var encoded: Data?
  private var sampling = false
  private var remoteSamplingUntil: CFTimeInterval = 0
  private weak var filterView: BFCamFilterView?

  private let lightingQueue = DispatchQueue(label: "bfcam.lighting", qos: .utility)
  private var lighting = false
  private var processing = false
  private var lightingRevision = 0
  private var sharedFaces: [Double]?
  private var lightingResult: [Double]?
  private var resultTime: CFTimeInterval = 0
  private var lightingTime: CFTimeInterval = 0
  private var lightingInterval = 0.18
  private var requestedAt: CFTimeInterval = 0

  var hasLighting: Bool {
    lock.lock(); defer { lock.unlock() }
    return lighting
  }

  func pollLighting(_ active: Bool, faces: [Double]?) -> [Double]? {
    lock.lock()
    if active != lighting { lightingRevision += 1 }
    lighting = active
    requestedAt = CACurrentMediaTime()
    lightingInterval = min(0.95, max(0.18, (faces?.first ?? 180) / 1000))
    sharedFaces = nil
    if active, let faces, faces.count >= 2 {
      sharedFaces = Array(faces.dropFirst())
    }
    let enabled = active || sampling || filterView != nil
    var result = active && requestedAt - resultTime <= 0.65 ? lightingResult : nil
    result?[3] = (requestedAt - resultTime) * 1000
    lightingResult = nil
    lock.unlock()
    if let connection = output.connection(with: .video), connection.isEnabled != enabled {
      connection.isEnabled = enabled
    }
    return result
  }

  var hasFilter: Bool {
    lock.lock(); defer { lock.unlock() }
    return filterView != nil
  }

  func setFilterView(_ view: BFCamFilterView?) {
    lock.lock()
    filterView = view
    let enabled = sampling || view != nil || lighting
    lock.unlock()
    output.connection(with: .video)?.isEnabled = enabled
  }

  func setSampling(_ value: Bool, remote: Bool = false) {
    lock.lock()
    sampling = value
    if remote { remoteSamplingUntil = CACurrentMediaTime() + 0.75 }
    if !value { encoded = nil; timestamp = 0; remoteSamplingUntil = 0 }
    lock.unlock()
  }
  private var timestamp: CFTimeInterval=0
  private var lastFrame: CFTimeInterval=0
  override init() {
    super.init()
    output.alwaysDiscardsLateVideoFrames=true
    output.videoSettings=[kCVPixelBufferPixelFormatTypeKey as String:kCVPixelFormatType_32BGRA]
    output.setSampleBufferDelegate(self,queue:DispatchQueue(label:"bfcam.preview.frames"))
  }
  func updateGeometry(aspect: CGFloat, orientation: AVCaptureVideoOrientation) {
    guard aspect.isFinite, aspect > 0 else { return }
    lock.lock()
    guard self.orientation != orientation || abs(self.aspect - aspect) > 0.005 else {
      lock.unlock()
      return
    }
    self.aspect = aspect
    self.orientation = orientation
    invalidateGeometryLocked()
    lock.unlock()
    if let connection = output.connection(with: .video), connection.isVideoOrientationSupported,
       connection.videoOrientation != orientation {
      connection.videoOrientation = orientation
    }
  }

  func invalidateGeometry() {
    lock.lock()
    invalidateGeometryLocked()
    lock.unlock()
  }

  private func invalidateGeometryLocked() {
    geometryRevision += 1
    lightingResult = nil
    geometryChangedAt = CACurrentMediaTime()
    encoded = nil
    timestamp = 0
  }

  func captureOutput(_ output: AVCaptureOutput,didOutput sampleBuffer: CMSampleBuffer,from connection: AVCaptureConnection) {
    let now=CACurrentMediaTime()
    guard let buffer = CMSampleBufferGetImageBuffer(sampleBuffer) else { return }
    lock.lock()
    let renderer = filterView
    let needsSnapshot = sampling
    let minimumFrameInterval = now < remoteSamplingUntil ? 0.075 : 0.25
    let aspect = self.aspect
    let revision = geometryRevision
    let settled = now - geometryChangedAt > 0.12
    lock.unlock()
    guard settled, aspect > 0 else { return }
    renderer?.submit(buffer)
    lock.lock()
    if lighting && !processing && now - lightingTime >= lightingInterval && now - requestedAt <= 1.4 &&
       (sharedFaces == nil || now - requestedAt <= 0.05) {
      processing = true
      lightingTime = now
      let token = lightingRevision
      // Shared ML Kit boxes carry the source JPEG frame time on this same clock.
      let faces = sharedFaces.flatMap { values -> [Double]? in
        if values.first == -1 { return [] }
        guard let stamp = values.first, now >= stamp, now - stamp <= 0.3 else { return nil }
        return Array(values.dropFirst())
      }
      lightingQueue.async { [self] in
        var result = LightingSampler.measure(buffer, aspect: aspect, shared: faces)
        result?[4] = now * 1000
        result?[2] = (CACurrentMediaTime() - now) * 1000
        lock.lock()
        if revision == geometryRevision && token == lightingRevision {
          resultTime = now
          lightingResult = result
        }
        processing = false
        lock.unlock()
      }
    }
    lock.unlock()
    guard needsSnapshot, now - lastFrame >= minimumFrameInterval else { return }
    lastFrame=now
    let image=CIImage(cvPixelBuffer:buffer);let size=image.extent
    let width=min(size.width,size.height*aspect),height=min(size.height,size.width/max(0.01,aspect))
    let crop=CGRect(x:(size.width-width)/2,y:(size.height-height)/2,width:width,height:height)
    let scale=min(1,1024/max(width,height))
    let resized=image.cropped(to:crop).transformed(by:CGAffineTransform(translationX:-crop.minX,y:-crop.minY)).transformed(by:CGAffineTransform(scaleX:scale,y:scale))
    let data=context.jpegRepresentation(of:resized,colorSpace:CGColorSpaceCreateDeviceRGB(),options:[:])
    lock.lock()
    if sampling && geometryRevision == revision { encoded = data; timestamp = now }
    lock.unlock()
  }
  func snapshot(maxAge: TimeInterval) throws -> (path: String, ageMs: Double, captureId: Double)? {
    lock.lock()
    let data = encoded
    let capturedAt = timestamp
    lock.unlock()
    let age = CACurrentMediaTime() - capturedAt
    guard let data, age >= 0, age < maxAge else { return nil }
    let file=FileManager.default.urls(for:.cachesDirectory,in:.userDomainMask)[0].appendingPathComponent("bfcam-preview-analysis-\(UUID().uuidString)-\(Int(capturedAt * 1000)).jpg")
    try data.write(to: file)
    return (file.absoluteString, (CACurrentMediaTime() - capturedAt) * 1000, capturedAt)
  }
}


// Metal uses the same color matrix as photo export and keeps Expo's original
// camera layer underneath, including while the first filtered frame is pending.
final class BFCamFilterView: UIView {
  override class var layerClass: AnyClass { CAMetalLayer.self }
  private var metalLayer: CAMetalLayer { layer as! CAMetalLayer }
  private var matrix: [Double] = []
  private var colorParameters: [String: Any]?
  private let context: CIContext
  private let commands: MTLCommandQueue
  private let availableRenderSlot = DispatchSemaphore(value: 1)
  private let colorSpace = CGColorSpace(name: CGColorSpace.sRGB)!
  private let frameLock = NSLock()
  private var pending: CVPixelBuffer?
  private var drawScheduled = false
  private var lastSubmitted = 0.0
  private var revision = 0
  private var submittedRevision: Int?
  private var presentedRevision: Int?
  private var requestID = 0
  private var firstFrame: ((Bool) -> Void)?

  init?(cameraBounds: CGRect) {
    guard let device = MTLCreateSystemDefaultDevice(), let commands = device.makeCommandQueue() else { return nil }
    self.commands = commands
    self.context = CIContext(mtlDevice: device, options: [
      .workingColorSpace: NSNull(),
      .cacheIntermediates: false
    ])
    super.init(frame: cameraBounds)
    autoresizingMask = [.flexibleWidth, .flexibleHeight]
    isUserInteractionEnabled = false
    isOpaque = false
    metalLayer.device = device
    metalLayer.pixelFormat = .bgra8Unorm
    metalLayer.framebufferOnly = false
    metalLayer.colorspace = colorSpace
    metalLayer.zPosition = 1
  }

  required init?(coder: NSCoder) { fatalError("init(coder:) is unsupported") }

  override func layoutSubviews() {
    super.layoutSubviews()
    let nativeScale = window?.screen.scale ?? contentScaleFactor
    let longestEdge = max(bounds.width, bounds.height)
    guard longestEdge > 0 else { return }
    // The preview can use fewer pixels without reducing the saved photo resolution.
    let scale = min(nativeScale, 1080 / longestEdge)
    metalLayer.contentsScale = scale
    metalLayer.drawableSize = CGSize(width: (bounds.width * scale).rounded(), height: (bounds.height * scale).rounded())
  }

  func updateMatrix(_ value: [Double]) -> Int {
    if matrix != value {
      revision += 1
      matrix = value
      if value.count == 20 {
        func channels(_ start: Int) -> CIVector {
          CIVector(x: value[start], y: value[start + 1], z: value[start + 2], w: value[start + 3])
        }
        colorParameters = [
          "inputRVector": channels(0),
          "inputGVector": channels(5),
          "inputBVector": channels(10),
          "inputAVector": channels(15),
          "inputBiasVector": CIVector(x: value[4], y: value[9], z: value[14], w: value[19])
        ]
      } else {
        colorParameters = nil
      }
      finishFirstFrame(false)
    }
    return revision
  }

  func whenPresented(_ requestedRevision: Int, _ completion: @escaping (Bool) -> Void) {
    guard requestedRevision == revision, !isHidden else { completion(false); return }
    if presentedRevision == requestedRevision { completion(true); return }
    finishFirstFrame(false)
    firstFrame = completion
    requestID += 1
    let request = requestID
    DispatchQueue.main.asyncAfter(deadline: .now() + 1.5) { [weak self] in
      guard let self, self.revision == requestedRevision, self.requestID == request, self.firstFrame != nil else { return }
      self.submittedRevision = nil
      self.finishFirstFrame(false)
    }
  }

  private func finishFirstFrame(_ success: Bool) {
    let completion = firstFrame
    firstFrame = nil
    completion?(success)
  }

  func submit(_ buffer: CVPixelBuffer) {
    frameLock.lock()
    let now = CACurrentMediaTime()
    guard !drawScheduled, now - lastSubmitted >= 1.0 / 30 - 0.004 else { frameLock.unlock(); return }
    lastSubmitted = now
    pending = buffer
    drawScheduled = true
    frameLock.unlock()
    DispatchQueue.main.async { [weak self] in self?.drawFrame() }
  }

  func reset() {
    frameLock.lock()
    pending = nil
    frameLock.unlock()
    revision += 1
    matrix = []
    colorParameters = nil
    submittedRevision = nil
    presentedRevision = nil
    finishFirstFrame(false)
  }

  private func drawFrame() {
    frameLock.lock()
    let buffer = pending
    pending = nil
    drawScheduled = false
    frameLock.unlock()
    guard !isHidden, window != nil, let colorParameters, let buffer else { return }
    // Skip frames under GPU load instead of waiting for a drawable on the UI thread.
    guard availableRenderSlot.wait(timeout: .now()) == .success else { return }
    var committed = false
    defer { if !committed { availableRenderSlot.signal() } }
    guard metalLayer.drawableSize.width > 0, metalLayer.drawableSize.height > 0,
      let drawable = metalLayer.nextDrawable(), let command = commands.makeCommandBuffer() else { return }
    let image = CIImage(cvPixelBuffer: buffer)
    let bounds = CGRect(x: 0, y: 0, width: drawable.texture.width, height: drawable.texture.height)
    let extent = image.extent
    guard extent.width > 0, extent.height > 0 else { return }
    let scale = max(bounds.width / extent.width, bounds.height / extent.height)
    let centered = image.transformed(by: CGAffineTransform(
      a: scale, b: 0, c: 0, d: scale,
      tx: bounds.midX - extent.midX * scale, ty: bounds.midY - extent.midY * scale))
    let filtered = centered.applyingFilter("CIColorMatrix", parameters: colorParameters)
    context.render(filtered, to: drawable.texture, commandBuffer: command, bounds: bounds, colorSpace: colorSpace)
    let frameRevision = revision
    if presentedRevision != frameRevision && submittedRevision != frameRevision {
      submittedRevision = frameRevision
      #if !targetEnvironment(simulator)
      drawable.addPresentedHandler { [weak self] displayed in
        guard displayed.presentedTime > 0 else { return }
        DispatchQueue.main.async {
          guard let self, self.revision == frameRevision, !self.isHidden else { return }
          self.presentedRevision = frameRevision
          self.finishFirstFrame(true)
        }
      }
      #endif
      command.addCompletedHandler { [weak self] result in
        #if targetEnvironment(simulator)
        if result.status == .completed {
          DispatchQueue.main.async {
            guard let self, self.revision == frameRevision, !self.isHidden else { return }
            self.presentedRevision = frameRevision
            self.finishFirstFrame(true)
          }
        }
        #endif
        guard result.status == .error else { return }
        DispatchQueue.main.async {
          guard let self, self.revision == frameRevision else { return }
          self.submittedRevision = nil
        }
      }
    }
    command.addCompletedHandler { [availableRenderSlot] _ in availableRenderSlot.signal() }
    command.present(drawable)
    committed = true
    command.commit()
  }
}

private enum LightingSampler {
  static func measure(_ buffer: CVPixelBuffer, aspect: CGFloat, shared: [Double]?) -> [Double]? {
    let width = CVPixelBufferGetWidth(buffer)
    let height = CVPixelBufferGetHeight(buffer)
    let w = min(width, Int(CGFloat(height) * aspect))
    let h = min(height, Int(CGFloat(width) / aspect))
    let x0 = (width - w) / 2
    let y0 = (height - h) / 2
    guard w > 0, h > 0, CVPixelBufferGetPixelFormatType(buffer) == kCVPixelFormatType_32BGRA else { return nil }
    var boxes: [(CGRect, Double)] = []
    if let shared {
      for i in stride(from: 0, to: shared.count - shared.count % 7, by: 7) {
        let valid = abs(shared[i+4]) <= 25 && abs(shared[i+5]) <= 20
        boxes.append((CGRect(x: Double(x0) + shared[i] * Double(w), y: Double(y0) + shared[i+1] * Double(h),
                             width: shared[i+2] * Double(w), height: shared[i+3] * Double(h)), valid ? shared[i+6] * .pi / 180 : .nan))
      }
    } else {
      let request = VNDetectFaceRectanglesRequest()
      try? VNImageRequestHandler(cvPixelBuffer: buffer, orientation: .up).perform([request])
      for face in request.results ?? [] {
        let rect = VNImageRectForNormalizedRect(face.boundingBox, width, height)
        let valid = abs(face.yaw?.doubleValue ?? 0) <= 0.436 && abs(face.pitch?.doubleValue ?? 0) <= 0.349
        boxes.append((CGRect(x: rect.minX, y: CGFloat(height) - rect.maxY, width: rect.width, height: rect.height),
                      valid ? -(face.roll?.doubleValue ?? 0) : .nan))
      }
    }
    guard CVPixelBufferLockBaseAddress(buffer, .readOnly) == kCVReturnSuccess else { return nil }
    defer { CVPixelBufferUnlockBaseAddress(buffer, .readOnly) }
    guard let base = CVPixelBufferGetBaseAddress(buffer)?.assumingMemoryBound(to: UInt8.self) else { return nil }
    let row = CVPixelBufferGetBytesPerRow(buffer)
    var bins = [Double](repeating: 0, count: 134)
    let thermal = ProcessInfo.processInfo.thermalState
    let heat: Double = thermal == .critical ? 4 : thermal == .serious ? 3 : 0
    var packet: [Double] = [1, heat, 0, 0, 0]
    func appendRegion(_ offset: Int) {
      for i in stride(from: offset, to: offset + 66, by: 3) {
        packet.append(bins[i] + 65536 * bins[i+1] + 4294967296 * bins[i+2])
      }
      packet.append(bins[offset+66])
    }
    func value(_ x: Int, _ y: Int) -> Double {
      let i = y * row + x * 4
      return (0.299 * Double(base[i+2]) + 0.587 * Double(base[i+1]) + 0.114 * Double(base[i])) / 255
    }
    func add(_ offset: Int, _ luma: Double) {
      bins[offset + min(63, Int(luma * 64))] += 1
      if luma <= 0.08 { bins[offset+64] += 1 }
      if luma >= 0.96 { bins[offset+65] += 1 }
      bins[offset+66] += luma
    }
    let step = max(1, Int(sqrt(Double(w*h) / 19200).rounded()))
    let masks = boxes.map { $0.0.insetBy(dx: -0.2 * $0.0.width, dy: -0.2 * $0.0.height) }
    for y in stride(from: y0 + step/2, to: y0+h, by: step) {
      for x in stride(from: x0 + step/2, to: x0+w, by: step) {
        let luma = value(x,y)
        add(0, luma)
        if !masks.contains(where: { $0.contains(CGPoint(x:x, y:y)) }) { add(67, luma) }
      }
    }
    appendRegion(0)
    appendRegion(67)
    let sorted = boxes.sorted { $0.0.width * $0.0.height > $1.0.width * $1.0.height }
    for (box, roll) in sorted {
      if packet.count >= 51 + 6 * 54 { break }
      guard box.width >= 80, box.height >= 80, roll.isFinite else { continue }
      bins = [Double](repeating: 0, count: 134 + 4*67)
      let c = cos(roll), s = sin(roll)
      for side in 0...1 {
        for j in 0..<20 {
          for i in 0..<16 {
            let dx = (side == 0 ? -1.0 : 1.0) * (0.08 + 0.22 * (Double(i)+0.5)/16) * Double(box.width)
            let dy = (-0.10 + 0.32 * (Double(j)+0.5)/20) * Double(box.height)
            let x = Int((Double(box.midX) + dx*c - dy*s).rounded())
            let y = Int((Double(box.midY) + dx*s + dy*c).rounded())
            if x >= x0 && x < x0+w && y >= y0 && y < y0+h {
              let luma = value(x,y)
              add(side*67, luma)
              add(134 + (side*2 + j/10)*67, luma)
            }
          }
        }
      }
      var medians: [Double] = []
      for index in 0..<4 {
        let offset = 134 + index * 67
        let count = bins[offset..<(offset+64)].reduce(0,+)
        guard count >= 125 else { break }
        var total = 0.0
        for bin in 0..<64 {
          total += bins[offset + bin]
          if total >= count / 2 {
            medians.append((Double(bin) + 0.5) / 64)
            break
          }
        }
      }
      guard medians.count == 4 else { continue }
      packet.append((Double(box.midX) - Double(x0)) / Double(w))
      packet.append((Double(box.midY) - Double(y0)) / Double(h))
      packet.append(Double(box.width) / Double(w))
      packet.append(Double(box.height) / Double(h))
      appendRegion(0)
      appendRegion(67)
      packet.append(contentsOf: medians)
    }
    return packet
  }
}
