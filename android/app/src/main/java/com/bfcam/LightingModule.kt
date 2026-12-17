package com.bfcam

import com.facebook.react.bridge.*
import com.margelo.nitro.camera.facedetector.BFCamLighting

class LightingModule(context: ReactApplicationContext) : ReactContextBaseJavaModule(context) {
  private val power = context.getSystemService(android.os.PowerManager::class.java)
  override fun getName() = "BFCamLighting"

  @ReactMethod
  fun poll(aspect: Double, only: Boolean, delay: Double, sceneOnly: Boolean, promise: Promise) {
    val heat = if (android.os.Build.VERSION.SDK_INT >= 29) power?.currentThermalStatus ?: 0 else 0
    val bins = BFCamLighting.poll(aspect, only, delay.toLong(), heat, sceneOnly)
    promise.resolve(bins?.let { Arguments.fromList(it.toList()) })
  }
}
