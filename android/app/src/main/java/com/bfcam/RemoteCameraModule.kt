package com.bfcam

import android.graphics.BitmapFactory
import android.graphics.Bitmap
import android.os.BatteryManager
import java.io.ByteArrayOutputStream
import android.os.SystemClock
import android.util.Base64
import com.facebook.react.bridge.Arguments
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod
import com.google.zxing.BarcodeFormat
import com.google.zxing.BinaryBitmap
import com.google.zxing.RGBLuminanceSource
import com.google.zxing.ReaderException
import com.google.zxing.common.HybridBinarizer
import com.google.zxing.qrcode.QRCodeReader
import com.google.zxing.qrcode.QRCodeWriter
import java.io.BufferedInputStream
import java.net.Inet4Address
import java.net.InetSocketAddress
import java.net.NetworkInterface
import java.net.URI
import java.net.ServerSocket
import java.net.Socket
import java.security.MessageDigest
import java.security.SecureRandom
import java.util.UUID
import java.util.concurrent.Executors
import java.util.concurrent.RejectedExecutionException
import java.util.concurrent.ScheduledThreadPoolExecutor
import java.util.concurrent.TimeUnit
import java.util.concurrent.atomic.AtomicReference

class RemoteCameraModule(context: ReactApplicationContext) : ReactContextBaseJavaModule(context) {
  private var session: Session? = null
  private val previewQueue = Executors.newSingleThreadExecutor()
  private val recentQueue = Executors.newSingleThreadExecutor()
  private val clientQueue = Executors.newSingleThreadExecutor()
  private val zoomQueue = Executors.newSingleThreadExecutor()
  private val cancelQueue = Executors.newSingleThreadExecutor()

  override fun getName() = "BFCamRemoteCamera"

  @Synchronized
  @ReactMethod
  fun start(promise: Promise) {
    try {
      check(session == null) { "Remote camera is already running" }
      val address = NetworkInterface.getNetworkInterfaces().toList()
        .firstOrNull { it.isUp && it.name.startsWith("wlan") }
        ?.inetAddresses?.toList()?.filterIsInstance<Inet4Address>()
        ?.firstOrNull { it.isSiteLocalAddress } ?: error("Connect the camera phone to Wi-Fi")
      val token = Base64.encodeToString(ByteArray(24).also { SecureRandom().nextBytes(it) },
        Base64.URL_SAFE or Base64.NO_PADDING or Base64.NO_WRAP)
      val listener = ServerSocket()
      val sessionId = UUID.randomUUID().toString()
      try {
        listener.bind(InetSocketAddress(address, 0), 4)
        val url = "bfcam-remote://${address.hostAddress}:${listener.localPort}/#$token"
        val qr = QRCodeWriter().encode(url, BarcodeFormat.QR_CODE, 0, 0)
        val path = buildString {
          for (y in 0 until qr.height) {
            for (x in 0 until qr.width) {
              if (qr[x, y]) append("M$x $y h1v1h-1z")
            }
          }
        }
        val pairing = Arguments.createMap().apply {
          putString("url", url)
          putString("id", sessionId)
          putString("qrPath", path)
          putInt("qrSize", qr.width)
        }
        val current = Session(listener, token, sessionId, ::dispatchImmediate)
        session = current
        Thread { current.serve() }.apply { isDaemon = true }.start()
        promise.resolve(pairing)
      } catch (error: Exception) {
        if (session?.id == sessionId) session = null
        listener.close()
        throw error
      }
    } catch (error: Exception) {
      promise.reject("REMOTE_CAMERA_START", error)
    }
  }

  @Synchronized
  @ReactMethod
  fun stop() {
    session?.close()
    session = null
  }

  @ReactMethod
  fun cameraHealth(promise: Promise) {
    val context = reactApplicationContext
    val battery = context.getSystemService(BatteryManager::class.java)
    promise.resolve(Arguments.createMap().apply {
      putInt("battery", battery?.getIntProperty(BatteryManager.BATTERY_PROPERTY_CAPACITY) ?: -1)
      putDouble("free", (context.getExternalFilesDir(null) ?: context.filesDir).usableSpace.toDouble())
    })
  }

  @ReactMethod
  fun cacheShot(sessionId: String, key: String, path: String, promise: Promise) {
    val host = synchronized(this) { session?.takeIf { it.id == sessionId } }
    if (host == null || !key.matches(Regex("[0-9]{10,16}"))) {
      promise.resolve(false)
      return
    }
    previewQueue.execute {
      val saved = runCatching {
        val file = path.removePrefix("file://")
        val opts = BitmapFactory.Options().apply { inJustDecodeBounds = true }
        BitmapFactory.decodeFile(file, opts)
        while (maxOf(opts.outHeight, opts.outWidth) / opts.inSampleSize.coerceAtLeast(1) > 1280) {
          opts.inSampleSize = opts.inSampleSize.coerceAtLeast(1) * 2
        }
        opts.inJustDecodeBounds = false
        val image = BitmapFactory.decodeFile(file, opts) ?: error("No photo")
        try {
          val bytes = ByteArrayOutputStream()
          check(image.compress(Bitmap.CompressFormat.JPEG, 72, bytes))
          if (bytes.size() > 270000) {
            bytes.reset()
            check(image.compress(Bitmap.CompressFormat.JPEG, 36, bytes))
          }
          check(bytes.size() in 1..270000)
          synchronized(host.shots) {
            host.shots[key] = bytes.toByteArray()
            if (host.shots.size > 10) host.shots.remove(host.shots.keys.first())
          }
          true
        } finally { image.recycle() }
      }.getOrDefault(false)
      promise.resolve(saved)
    }
  }

  @Synchronized
  @ReactMethod
  fun hasRecentFrameRequest(promise: Promise) {
    promise.resolve(session?.hasRecentFrameRequest() == true)
  }

  @Synchronized
  @ReactMethod
  fun updateFrame(jpeg: String?, frameZoom: Double?, guides: String, outline: String, cameraState: String, promise: Promise) {
    val current = session
    if (current == null) {
      promise.resolve(null)
      return
    }
    current.guides = safeHeader(guides, "[]")
    current.outline = safeHeader(outline, "null")
    current.cameraState = safeHeader(cameraState, "{}")
    if (jpeg != null && jpeg.length <= 350_000) {
      current.frame = PreviewFrame(
        Base64.decode(jpeg, Base64.NO_WRAP),
        SystemClock.elapsedRealtime() + 1000,
        frameZoom?.takeIf { it.isFinite() && it > 0 },
      )
    }
    val queued = current.command.getAndSet(null)
    promise.resolve(queued?.takeIf { it.expiresAt > SystemClock.elapsedRealtime() }?.name)
  }

  override fun invalidate() {
    stop()
    previewQueue.shutdownNow()
    recentQueue.shutdownNow()
    clientQueue.shutdownNow()
    zoomQueue.shutdownNow()
    cancelQueue.shutdownNow()
    super.invalidate()
  }

  @ReactMethod
  fun scanFrame(jpeg: String, promise: Promise) {
    clientQueue.execute {
      try {
        val bytes = Base64.decode(jpeg, Base64.NO_WRAP)
        val bitmap = BitmapFactory.decodeByteArray(bytes, 0, bytes.size)
        val payload = bitmap?.let {
          try {
            val pixels = IntArray(it.width * it.height)
            it.getPixels(pixels, 0, it.width, 0, 0, it.width, it.height)
            QRCodeReader().decode(BinaryBitmap(HybridBinarizer(
              RGBLuminanceSource(it.width, it.height, pixels)))).text
          } finally {
            it.recycle()
          }
        }
        promise.resolve(payload)
      } catch (_: ReaderException) {
        promise.resolve(null)
      } catch (error: Exception) {
        promise.reject("REMOTE_SCAN", error)
      }
    }
  }

  @ReactMethod
  fun requestRemote(pairing: String, action: String, promise: Promise) {
    val queue = when {
      action.startsWith("recent/") -> recentQueue
      action == "burst-stop" -> cancelQueue
      isCancelAction(action) -> cancelQueue
      action.startsWith("zoom/") -> zoomQueue
      action == "frame" -> previewQueue
      else -> clientQueue
    }
    queue.execute {
      try {
        val url = URI(pairing)
        val host = url.host ?: error("Missing host")
        val parts = host.split('.').map { it.toIntOrNull() ?: -1 }
        require(parts.size == 4 && parts.all { it in 0..255 } &&
          (parts[0] == 10 || (parts[0] == 172 && parts[1] in 16..31) ||
          (parts[0] == 192 && parts[1] == 168)))
        val token = url.rawFragment.orEmpty()
        require(url.scheme == "bfcam-remote" && url.port in 1..65535 && url.rawUserInfo == null &&
          url.rawPath == "/" && url.rawQuery == null && token.matches(Regex("[A-Za-z0-9_-]{32}")))
        val readImage = action == "frame" || action.matches(Regex("recent/[0-9]{10,16}"))
        require(readImage || isAction(action))
        Socket().use { socket ->
          socket.connect(InetSocketAddress(host, url.port), 1500)
          socket.soTimeout = 1500
          val method = if (readImage) "GET" else "POST"
          socket.getOutputStream().write(("$method /$action HTTP/1.1\r\nHost: $host:${url.port}\r\n" +
            "Authorization: Bearer $token\r\nX-BFCam-Client: app\r\nConnection: close\r\n\r\n").toByteArray())
          val input = BufferedInputStream(socket.getInputStream())
          val status = readLine(input)?.split(' ')?.getOrNull(1)?.toIntOrNull() ?: error("Invalid response")
          val headers = mutableMapOf<String, String>()
          repeat(20) {
            val line = readLine(input) ?: error("Incomplete response")
            if (line.isEmpty()) {
              val result = Arguments.createMap()
              result.putInt("status", status)
              if (action == "frame" && (status == 200 || status == 204)) {
                result.putString("cameraState", headers["x-bfcam-camera-state"])
              }
              if (status == 200 && readImage) {
                val length = headers["content-length"]?.toIntOrNull() ?: error("Missing frame size")
                require(length in 1..270000)
                val frame = ByteArray(length)
                var offset = 0
                while (offset < length) {
                  val count = input.read(frame, offset, length - offset)
                  if (count < 0) error("Incomplete frame")
                  offset += count
                }
                result.putString("jpeg", Base64.encodeToString(frame, Base64.NO_WRAP))
                result.putString("guides", headers["x-bfcam-guides"])
                result.putString("outline", headers["x-bfcam-outline"])
              }
              promise.resolve(result)
              return@execute
            }
            val delimiter = line.indexOf(':')
            if (delimiter > 0) headers[line.substring(0, delimiter).lowercase()] = line.substring(delimiter + 1).trim()
          }
          error("Too many response headers")
        }
      } catch (error: Exception) {
        promise.reject("REMOTE_REQUEST", error)
      }
    }
  }

  @Synchronized
  private fun dispatchImmediate(sessionId: String, action: String): Boolean {
    if (session?.id != sessionId || !reactApplicationContext.hasActiveReactInstance()) return false
    val event = Arguments.createMap().apply {
      putString("sessionId", sessionId)
      putString("action", action)
    }
    reactApplicationContext.emitDeviceEvent("BFCamRemoteImmediate", event)
    return true
  }

  private data class Command(val name: String, val expiresAt: Long)
  private data class PreviewFrame(val jpeg: ByteArray, val expiresAt: Long, val zoom: Double?)

  private class Session(
    private val listener: ServerSocket,
    private val token: String,
    val id: String,
    private val dispatchImmediate: (String, String) -> Boolean,
  ) {
    val shots = linkedMapOf<String, ByteArray>()
    @Volatile var frame: PreviewFrame? = null
    @Volatile private var frameDemandUntil = 0L

    fun hasRecentFrameRequest() = frameDemandUntil > SystemClock.elapsedRealtime()

    @Volatile var guides = "[]"
    @Volatile var outline = "null"
    @Volatile var cameraState = "{}"
    @Volatile private var activeClient: Socket? = null
    private val frameClient = AtomicReference<Socket?>()
    private val frameWriter = Executors.newSingleThreadExecutor()
    private val frameTimeouts = ScheduledThreadPoolExecutor(1).apply { removeOnCancelPolicy = true }
    val command = AtomicReference<Command?>()

    fun close() {
      listener.close()
      activeClient?.close()
      frameClient.getAndSet(null)?.close()
      frameWriter.shutdownNow()
      frameTimeouts.shutdownNow()
    }

    fun serve() {
      while (!listener.isClosed) {
        try {
          val client = listener.accept()
          activeClient = client
          var writingFrame = false
          try {
            if (!listener.isClosed) writingFrame = respond(client)
          } finally {
            activeClient = null
            if (!writingFrame) client.close()
          }
        } catch (_: java.io.IOException) {
          // A disconnected or malformed client does not end the sharing session.
        }
      }
    }

    private fun writeFrameAsync(client: Socket, image: PreviewFrame): Boolean {
      if (!frameClient.compareAndSet(null, client)) return false
      val frameGuides = guides
      val frameOutline = outline
      val state = cameraState
      try {
        // Closing the socket also interrupts a blocked JPEG write.
        val timeout = frameTimeouts.schedule({ runCatching { client.close() } }, 1, TimeUnit.SECONDS)
        try {
          frameWriter.execute {
            try {
              client.use { write(it, "200 OK", "image/jpeg", image.jpeg, frameGuides, frameOutline, state, image.zoom) }
            } catch (_: java.io.IOException) {
              // The client or frame deadline closed this preview connection.
            } finally {
              timeout.cancel(false)
              frameClient.compareAndSet(client, null)
            }
          }
        } catch (error: RejectedExecutionException) {
          timeout.cancel(false)
          throw error
        }
        return true
      } catch (_: RejectedExecutionException) {
        frameClient.compareAndSet(client, null)
        return false
      }
    }

    private fun respond(client: Socket): Boolean {
      client.soTimeout = 750
      val input = BufferedInputStream(client.getInputStream())
      val request = readLine(input) ?: return false
      val headers = mutableMapOf<String, String>()
      repeat(24) {
        val line = readLine(input) ?: return false
        if (line.isEmpty()) {
          val authorized = headers["x-bfcam-client"] == "app" && MessageDigest.isEqual(
            (headers["authorization"] ?: "").toByteArray(), "Bearer $token".toByteArray())
          val route = request.substringBeforeLast(' ')
          when {
            !authorized -> write(client, "403 Forbidden")
            route.startsWith("GET /recent/") -> {
              val photo = synchronized(shots) { shots[route.removePrefix("GET /recent/")] }
              if (photo == null) write(client, "404 Not Found")
              else if (writeFrameAsync(client, PreviewFrame(photo, 0L, null))) return true
              else write(client, "409 Conflict")
            }
            route == "GET /frame" -> {
              frameDemandUntil = SystemClock.elapsedRealtime() + 1500
              val image = frame?.takeIf { it.expiresAt > SystemClock.elapsedRealtime() }
              if (image != null && writeFrameAsync(client, image)) return true
              write(client, "204 No Content", cameraState = cameraState)
            }
            route == "POST /burst-stop" -> {
              command.updateAndGet { it?.takeUnless { pending -> pending.name.startsWith("burst/") } }
              val sent = dispatchImmediate(id, "burst-stop")
              write(client, if (sent) "202 Accepted" else "409 Conflict")
            }
            route.startsWith("POST /") && isCancelAction(route.removePrefix("POST /")) -> {
              command.updateAndGet { it?.takeUnless { pending -> pending.name == "auto-shutter-on" } }
              val sent = dispatchImmediate(id, route.removePrefix("POST /"))
              write(client, if (sent) "202 Accepted" else "409 Conflict")
            }
            route.startsWith("POST /zoom/") && isAction(route.removePrefix("POST /")) -> {
              val sent = dispatchImmediate(id, route.removePrefix("POST /"))
              write(client, if (sent) "202 Accepted" else "409 Conflict")
            }
            route.startsWith("POST /") && isAction(route.removePrefix("POST /")) -> {
              val now = SystemClock.elapsedRealtime()
              val next = Command(route.removePrefix("POST /"), now + 1500)
              val queued = command.updateAndGet { pending ->
                pending?.takeIf { it.expiresAt > now } ?: next
              } === next
              write(client, if (queued) "202 Accepted" else "409 Conflict")
            }
            else -> write(client, "404 Not Found")
          }
          return false
        }
        val delimiter = line.indexOf(':')
        if (delimiter <= 0) return false
        headers[line.substring(0, delimiter).lowercase()] = line.substring(delimiter + 1).trim()
      }
      return false
    }

    private fun write(client: Socket, status: String, type: String = "text/plain", body: ByteArray = byteArrayOf(), guides: String? = null, outline: String? = null, cameraState: String? = null, frameZoom: Double? = null) {
      val output = client.getOutputStream()
      val guideHeader = guides?.let { "X-BFCam-Guides: $it\r\n" } ?: ""
      val cameraHeader = cameraState?.let { "X-BFCam-Camera-State: $it\r\n" }.orEmpty()
      val zoomHeader = frameZoom?.let { "X-BFCam-Frame-Zoom: $it\r\n" }.orEmpty()
      output.write(("HTTP/1.1 $status\r\nContent-Type: $type\r\nContent-Length: ${body.size}\r\n" +
        "Cache-Control: no-store\r\nReferrer-Policy: no-referrer\r\nX-Content-Type-Options: nosniff\r\n" +
        "$guideHeader${outline?.let { "X-BFCam-Outline: $it\r\n" }.orEmpty()}$cameraHeader${zoomHeader}Connection: close\r\n\r\n").toByteArray())
      output.write(body)
      output.flush()
    }
  }

  private companion object {
    val ACTIONS = setOf("shutter", "auto-shutter-on", "auto-shutter-off", "video-start", "video-stop", "guides", "outline", "next-guide", "mirror-outline", "flip", "ultrawide", "telephoto", "flash", "smart", "opacity", "follow", "mirror-guide", "reset-outline", "rotate-left", "rotate-right", "delay", "smart-dismiss", "smart-back", "smart-retry")
    val PARAMETERIZED_ACTION = Regex("(?:(?:template|pose|scenario)/[a-z0-9-]{1,72}|recommend/[a-f0-9]{1,8}/[0-9]{1,2}|(?:filter|film)/[0-9]{1,3}|strength/[0-9]{1,3}|fill/[0-3]|lamp/[0-3]|zoom/[0-9]{1,3}(?:\\.[0-9]{1,4})?|focus/[01](?:\\.[0-9]{1,4})?/[01](?:\\.[0-9]{1,4})?|placement/(?:[01](?:\\.[0-9]{1,4})?/){2}[0-2](?:\\.[0-9]{1,4})?)")
    val CANCEL_ACTION = Regex("auto-shutter-off(?:/[a-z0-9]{8,40})?")
    fun isCancelAction(action: String) = CANCEL_ACTION.matches(action)
    fun isAction(action: String) = action == "burst-stop" || action.matches(Regex("burst/(3|5|10)/[1235]")) || action in ACTIONS || isCancelAction(action) || PARAMETERIZED_ACTION.matches(action)
    fun safeHeader(value: String, fallback: String): String =
      value.takeIf { it.length <= 8192 && it.all { character -> character in ' '..'~' } } ?: fallback

    fun readLine(input: BufferedInputStream): String? {
      val line = StringBuilder()
      repeat(8300) {
        val value = input.read()
        if (value == -1) return null
        if (value == 10) return line.toString().removeSuffix("\r")
        line.append(value.toChar())
      }
      return null
    }
  }
}
