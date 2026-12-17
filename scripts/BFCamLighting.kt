package com.margelo.nitro.camera.facedetector

import android.os.SystemClock
import androidx.camera.core.ImageProxy
import com.google.mlkit.vision.face.Face
import kotlin.math.*

object BFCamLighting {
  private val worker = java.util.concurrent.Executors.newSingleThreadExecutor()
  private var lightingOnly = false
  private var sceneOnly = false
  private var lastDetection = -1000L
  private var requestedAt = -1000L
  private var sampledAt = -1000L
  private var latest: DoubleArray? = null
  private var aspect = 0.0
  private var generation = 0
  private var validFrom = 0L
  private var interval = 180L
  private var thermal = 0

  @Synchronized fun bypassFaces(now: Long) = sceneOnly && lightingOnly && now - requestedAt <= 1400

  @Synchronized fun skipDetection(now: Long): Boolean {
    if (!lightingOnly || now - requestedAt > 1400) return false
    if (now - lastDetection < interval) return true
    lastDetection = now
    return false
  }

  // Keep proxy completion alive even when the camera output is being disposed.
  @Synchronized fun callbacks(now: Long): java.util.concurrent.Executor =
    if (aspect > 0 && now - requestedAt <= 700) worker else com.google.android.gms.tasks.TaskExecutors.MAIN_THREAD

  @Synchronized fun poll(ratio: Double, only: Boolean, delay: Long, heat: Int, warningsOnly: Boolean): DoubleArray? {
    val now = SystemClock.elapsedRealtime()
    interval = delay.coerceIn(180, 950)
    thermal = heat
    if (ratio != aspect || now - requestedAt > 1400) {
      generation++
      validFrom = now
      latest = null
      aspect = ratio
    }
    lightingOnly = only && ratio > 0
    sceneOnly = warningsOnly
    requestedAt = now
    val result = latest
    latest = null
    if (result == null || now - sampledAt > 650) return null
    result[3] = (now - sampledAt).toDouble()
    return result
  }

  @androidx.annotation.OptIn(androidx.camera.core.ExperimentalGetImage::class)
  fun measure(image: ImageProxy, faces: List<Face>, now: Long) {
    val ratio: Double
    val session: Int
    val heat: Int
    synchronized(this) {
      if (aspect <= 0 || now < validFrom || now - requestedAt > 1400 || now - sampledAt < interval) return
      heat = thermal
      ratio = aspect
      session = generation
    }
    val plane = image.planes.first()
    val bytes = plane.buffer.duplicate()
    val rotation = image.imageInfo.rotationDegrees
    val sideways = rotation == 90 || rotation == 270
    val crop = image.cropRect
    val width = if (sideways) crop.height() else crop.width()
    val height = if (sideways) crop.width() else crop.height()
    val w = min(width, (height * ratio).roundToInt())
    val h = min(height, (width / ratio).roundToInt())
    val left = (width - w) / 2
    val top = (height - h) / 2
    if (w <= 0 || h <= 0 || plane.rowStride <= 0 || plane.pixelStride <= 0) return
    val lastByte = (crop.bottom - 1L) * plane.rowStride + (crop.right - 1L) * plane.pixelStride
    if (lastByte >= bytes.remaining()) return
    val bins = DoubleArray(134)
    val packet = ArrayList<Double>(200)
    val range = if (android.os.Build.VERSION.SDK_INT >= 33) {
      android.hardware.DataSpace.getRange(image.image?.dataSpace ?: 0)
    } else 0
    val limited = range == android.hardware.DataSpace.RANGE_LIMITED
    packet.add(if (limited || range == android.hardware.DataSpace.RANGE_FULL) 1.0 else .70)
    packet.add(heat.toDouble())
    packet.add(0.0) // processing time
    packet.add(0.0) // age when read
    packet.add(now.toDouble())
    fun sample(x: Int, y: Int): Double {
      val u = if (sideways) y else x
      val v = if (sideways) x else y
      val column = if (rotation == 180 || rotation == 270) crop.right - 1 - u else crop.left + u
      val row = if (rotation == 90 || rotation == 180) crop.bottom - 1 - v else crop.top + v
      val index = bytes.position() + row * plane.rowStride + column * plane.pixelStride
      val raw = bytes.get(index).toInt() and 255
      val luma = if (limited) ((raw - 16) / 219.0).coerceIn(0.0, 1.0) else raw / 255.0
      return luma
    }
    val step = max(1, sqrt(w * h / 19200.0).roundToInt())
    // ML Kit bounds refer to the upright full image, including the crop offset.
    val originX = when (rotation) {
      90 -> image.height - crop.bottom
      180 -> image.width - crop.right
      270 -> crop.top
      else -> crop.left
    }
    val originY = when (rotation) {
      90 -> crop.left
      180 -> image.height - crop.bottom
      270 -> image.width - crop.right
      else -> crop.top
    }
    for (y in top + step/2 until top+h step step) {
      for (x in left + step/2 until left+w step step) {
        val value = sample(x, y)
        add(bins, 0, value)
        if (faces.none {
            val box = it.boundingBox
            abs(x + originX - box.exactCenterX()) < box.width() * .7 &&
              abs(y + originY - box.exactCenterY()) < box.height() * .7
          }) add(bins, 67, value)
      }
    }
    appendRegion(packet, bins, 0)
    appendRegion(packet, bins, 67)
    val cheeks = DoubleArray(134)
    val patches = Array(4) { DoubleArray(67) }
    for (face in faces.sortedByDescending { it.boundingBox.width() * it.boundingBox.height() }) {
      if (packet.size >= 51 + 6 * 54) break
      val box = face.boundingBox
      if (box.width() < 80 || box.height() < 80 || abs(face.headEulerAngleY) > 25 ||
          abs(face.headEulerAngleX) > 20) continue
      val cx = box.exactCenterX() - originX
      val cy = box.exactCenterY() - originY
      val roll = Math.toRadians(face.headEulerAngleZ.toDouble())
      val c = cos(roll)
      val s = sin(roll)
      cheeks.fill(0.0)
      patches.forEach { it.fill(0.0) }
      for (side in 0..1) for (j in 0..19) for (i in 0..15) {
        val dx = (if (side == 0) -1 else 1) * (.08 + .22 * (i+.5)/16) * box.width()
        val dy = (-.10 + .32 * (j+.5)/20) * box.height()
        val x = (cx + dx*c - dy*s).roundToInt()
        val y = (cy + dx*s + dy*c).roundToInt()
        if (x in left until left+w && y in top until top+h) {
          val value = sample(x, y)
          add(cheeks, side*67, value)
          add(patches[side*2 + j/10], 0, value)
        }
      }
      val medians = patches.map { patch ->
        var count = 0.0
        for (bin in 0..63) count += patch[bin]
        if (count < 125) return@map -1.0
        var total = 0.0
        val median = (0..63).first { bin ->
          total += patch[bin]
          total >= count / 2
        }
        (median + .5) / 64
      }
      if (medians.any { it < 0 }) continue
      packet.add((cx - left).toDouble() / w)
      packet.add((cy - top).toDouble() / h)
      packet.add(box.width().toDouble() / w)
      packet.add(box.height().toDouble() / h)
      appendRegion(packet, cheeks, 0)
      appendRegion(packet, cheeks, 67)
      packet.addAll(medians)
    }
    synchronized(this) {
      if (generation == session) {
        packet[2] = (SystemClock.elapsedRealtime() - now).toDouble()
        sampledAt = now
        latest = packet.toDoubleArray()
      }
    }
  }

  // Each histogram count fits in 16 bits. Three counts fit exactly in a JS number.
  private fun appendRegion(packet: MutableList<Double>, bins: DoubleArray, offset: Int) {
    for (i in offset until offset + 66 step 3) {
      packet.add(bins[i] + 65536.0 * bins[i+1] + 4294967296.0 * bins[i+2])
    }
    packet.add(bins[offset + 66])
  }

  private fun add(bins: DoubleArray, offset: Int, value: Double) {
    bins[offset + min(63, (value * 64).toInt())]++
    if (value <= .08) bins[offset + 64]++
    if (value >= .96) bins[offset + 65]++
    bins[offset + 66] += value
  }
}
