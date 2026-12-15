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
    // FOV derives from the active formats, so the label follows hardware rather than a fixed 0.5x.
    let radians = Double.pi / 360
    let factor = main.map { tan(Double($0.activeFormat.videoFieldOfView) * radians) / tan(Double(device.activeFormat.videoFieldOfView) * radians) } ?? 1
    var result: [String: Any] = ["previewFrames": true, "minimumExposure": Double(device.minExposureTargetBias), "maximumExposure": Double(device.maxExposureTargetBias), "minimum": Double(device.minAvailableVideoZoomFactor), "maximum": Double(device.maxAvailableVideoZoomFactor), "displayFactor": factor, "hasFlash": device.hasFlash, "focusSupported": device.isFocusPointOfInterestSupported && device.isFocusModeSupported(.autoFocus)]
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
        device.videoZoomFactor = max(device.minAvailableVideoZoomFactor, min(device.maxAvailableVideoZoomFactor, CGFloat(ratio)))
        promise.resolve(true)
      } catch { promise.reject(Exception(name: "BFCAM_ZOOM_FAILED", description: "無法調整倍率。", code: "BFCAM_ZOOM_FAILED").causedBy(error)) }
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

  func bfcamUpdatePreviewGeometry() {
    guard bounds.width > 0, bounds.height > 0 else { return }
    let aspect = bounds.width / bounds.height
    let orientation = ExpoCameraUtils.videoOrientation(for: deviceOrientation)
    sessionQueue.async { [weak self] in
      self?.bfcamFrames?.updateGeometry(aspect: aspect, orientation: orientation)
    }
  }

  func bfcamPreview(_ promise: Promise, remote: Bool = false) {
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
      do { promise.resolve(try frames.snapshot()) }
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
      if !frames.hasFilter { frames.output.connection(with: .video)?.isEnabled = false }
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

  var hasFilter: Bool {
    lock.lock(); defer { lock.unlock() }
    return filterView != nil
  }

  func setFilterView(_ view: BFCamFilterView?) {
    lock.lock()
    filterView = view
    let enabled = sampling || view != nil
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
    geometryRevision += 1
    geometryChangedAt = CACurrentMediaTime()
    encoded = nil
    timestamp = 0
    lock.unlock()
    if let connection = output.connection(with: .video), connection.isVideoOrientationSupported,
       connection.videoOrientation != orientation {
      connection.videoOrientation = orientation
    }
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
  func snapshot() throws -> String? {
    lock.lock();let data=encoded;let age=CACurrentMediaTime()-timestamp;lock.unlock()
    guard let data,age<2 else {return nil}
    let file=FileManager.default.urls(for:.cachesDirectory,in:.userDomainMask)[0].appendingPathComponent("bfcam-preview-analysis-\(UUID().uuidString).jpg")
    try data.write(to:file);return file.absoluteString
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
    let scale = min(nativeScale, 1440 / longestEdge)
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
    let fitted = image.transformed(by: CGAffineTransform(scaleX: scale, y: scale))
    let centered = fitted.transformed(by: CGAffineTransform(
      translationX: bounds.midX - fitted.extent.midX, y: bounds.midY - fitted.extent.midY))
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
