const fs = require('fs');
const path = require('path');

const detectorPath = path.join(
  __dirname,
  '..',
  'node_modules',
  'react-native-vision-camera-face-detector',
  'android',
  'src',
  'main',
  'java',
  'com',
  'margelo',
  'nitro',
  'camera',
  'facedetector',
  'HybridImageFaceDetector.kt',
);

const brokenImplementation = `  private fun resolveInputImage(
    input: Any?
  ): String {
    return when (input) {
      is String -> input
      is Map<*, *> -> {
        val uri = input["uri"] as? String
        uri ?: throw IllegalArgumentException("Invalid image object: missing 'uri'")
      }
      else -> throw IllegalArgumentException("Invalid image type. Expected string or { uri }")
    }
  }`;

const fixedImplementation = `  private fun resolveInputImage(
    input: InputImage
  ): String {
    return input.match(
      first = { it },
      second = { throw IllegalArgumentException("Numeric image resources are not supported on Android") },
      third = { it.uri }
    )
  }`;

if (!fs.existsSync(detectorPath)) {
  throw new Error(`Face detector source was not found at ${detectorPath}`);
}

const source = fs.readFileSync(detectorPath, 'utf8');
if (source.includes(fixedImplementation)) {
  console.log('VisionCamera face detector Android patch is already applied.');
} else if (source.includes(brokenImplementation)) {
  fs.writeFileSync(
    detectorPath,
    source.replace(brokenImplementation, fixedImplementation),
    'utf8',
  );
  console.log('Patched VisionCamera face detector Android InputImage handling.');
} else {
  throw new Error(
    'VisionCamera face detector source changed; review the Android InputImage patch.',
  );
}

// Both callbacks run on the analyzer's serial executor so the proxy stays valid.
const output = path.join(path.dirname(detectorPath), 'HybridFaceDetectorOutput.kt');
const original = fs.readFileSync(output, 'utf8');
if (!original.includes('BFCamLighting.skipDetection')) {
  const patched = original
    .replace('val inputImage = InputImage.fromMediaImage', `val started = android.os.SystemClock.elapsedRealtime()
      if (BFCamLighting.skipDetection(started)) {
        imageProxy.close()
        isBusy.set(false)
        return
      }
      val callbacks = BFCamLighting.callbacks(started)
      val inputImage = InputImage.fromMediaImage`)
    .replace('.addOnSuccessListener { faces ->', `.addOnSuccessListener(callbacks) { faces ->
          runCatching { BFCamLighting.measure(imageProxy, faces, started) }`)
    .replace('.addOnCompleteListener {', '.addOnCompleteListener(callbacks) {');
  if (!patched.includes('val started =') || !patched.includes('BFCamLighting.measure') ||
      !patched.includes('.addOnCompleteListener(callbacks)')) throw Error('Review CameraX lighting patch');
  fs.writeFileSync(output, patched);
}
const analyzer = fs.readFileSync(output, 'utf8');
if (!analyzer.includes('BFCamLighting.bypassFaces')) {
  const anchor = '      val callbacks = BFCamLighting.callbacks(started)';
  if (!analyzer.includes(anchor)) throw Error('Review lighting scene-only patch');
  fs.writeFileSync(output, analyzer.replace(anchor, `      if (BFCamLighting.bypassFaces(started)) {
        try {
          runCatching { BFCamLighting.measure(imageProxy, emptyList(), started) }
        } finally {
          imageProxy.close()
          isBusy.set(false)
        }
        return
      }
${anchor}`));
}
fs.copyFileSync(path.join(__dirname, 'BFCamLighting.kt'), path.join(path.dirname(output), 'BFCamLighting.kt'));

// CameraX lends the proxy to the active task through its completion callback.
// Disposing a preview revokes results immediately and leaves owned work to settle.
const liveSource = fs.readFileSync(output, 'utf8');
if (!liveSource.includes('private val lifecycleLock = Any()')) {
  const patched = liveSource
    .replace('  private var isBusy = AtomicBoolean(false)', `  private companion object {
    val physicalInFlight = AtomicBoolean(false)
  }
  private val lifecycleLock = Any()
  private var hasRequest = false
  private var disposed = false`)
    .replace(`    orientationManager.stopDeviceOrientationListener()
    faceDetector.close()
    executor.close()`, `    imageAnalysis?.clearAnalyzer()
    synchronized(lifecycleLock) {
      if (disposed) return
      disposed = true
      if (!hasRequest) faceDetector.close()
    }
    orientationManager.stopDeviceOrientationListener()
    executor.shutdown()`)
    .replace(`    try {
      if (!isBusy.compareAndSet(false, true)) {
        // pipeline is busy. close image & return
        imageProxy.close()
        return
      }
`, `    val acquired = synchronized(lifecycleLock) {
      if (disposed || !physicalInFlight.compareAndSet(false, true)) false
      else {
        hasRequest = true
        true
      }
    }
    if (!acquired) {
      imageProxy.close()
      return
    }
    val released = AtomicBoolean(false)
    fun complete() {
      if (!released.compareAndSet(false, true)) return
      try {
        imageProxy.close()
      } finally {
        synchronized(lifecycleLock) {
          hasRequest = false
          try { if (disposed) faceDetector.close() } finally { physicalInFlight.set(false) }
        }
      }
    }
    fun canPublish() = synchronized(lifecycleLock) { !disposed }
    try {
`)
    .replace(/imageProxy\.close\(\)\n(\s*)isBusy\.set\(false\)/g, 'complete()')
    .replace('.addOnSuccessListener(callbacks) { faces ->\n          runCatching', `.addOnSuccessListener(callbacks) { faces ->
          if (!canPublish() || android.os.SystemClock.elapsedRealtime() - started >= 500L) return@addOnSuccessListener
          runCatching`)
    .replace('          options.onFacesDetected(hybridFaces)', '          if (canPublish()) options.onFacesDetected(hybridFaces)')
    .replace('.addOnFailureListener { error ->\n          options.onError(error)', '.addOnFailureListener(callbacks) { error ->\n          if (canPublish()) options.onError(error)')
    .replace('      options.onError(error)\n    }', '      if (canPublish()) options.onError(error)\n    }');
  if (patched.includes('isBusy') || !patched.includes('executor.shutdown()') ||
      !patched.includes('physicalInFlight.compareAndSet(false, true)') ||
      !patched.includes('>= 500L')) throw Error('Review CameraX analysis lifecycle patch');
  fs.writeFileSync(output, patched);
}
