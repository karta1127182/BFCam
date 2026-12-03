package com.bfcam

import android.graphics.Canvas
import android.graphics.ColorMatrixColorFilter
import android.graphics.Paint
import android.view.TextureView
import android.view.View
import android.view.ViewGroup
import com.facebook.react.bridge.ReadableArray
import com.facebook.react.uimanager.ThemedReactContext
import com.facebook.react.uimanager.annotations.ReactProp
import com.facebook.react.views.view.ReactViewGroup
import com.facebook.react.views.view.ReactViewManager

class CameraFilterPreviewManager : ReactViewManager() {
  override fun getName() = "BFCamFilterPreview"

  override fun createViewInstance(context: ThemedReactContext): ReactViewGroup =
    CameraFilterPreviewView(context)

  override fun onDropViewInstance(view: ReactViewGroup) {
    (view as CameraFilterPreviewView).updateFilter(null)
    super.onDropViewInstance(view)
  }

  @ReactProp(name = "colorMatrix")
  fun setColorMatrix(view: ReactViewGroup, values: ReadableArray?) {
    val paint = values?.takeIf { it.size() == 20 }?.let { matrix ->
      Paint().apply {
        // Skia uses normalized channel offsets. Android uses offsets in 0..255 units.
        colorFilter = ColorMatrixColorFilter(FloatArray(20) { index ->
          val value = matrix.getDouble(index)
          (if (index % 5 == 4) value * 255 else value).toFloat()
        })
      }
    }
    (view as CameraFilterPreviewView).updateFilter(paint)
  }
}

private class CameraFilterPreviewView(context: ThemedReactContext) : ReactViewGroup(context) {
  private var preview: TextureView? = null
  private var paint: Paint? = null

  fun updateFilter(next: Paint?) {
    paint = next
    updatePreview(force = true)
    invalidate()
  }

  override fun dispatchDraw(canvas: Canvas) {
    // CameraX can replace its TextureView when reconnecting the camera.
    if (paint != null) updatePreview()
    super.dispatchDraw(canvas)
  }

  override fun onDetachedFromWindow() {
    preview?.setLayerType(View.LAYER_TYPE_HARDWARE, null)
    preview = null
    super.onDetachedFromWindow()
  }

  private fun updatePreview(force: Boolean = false) {
    val next = if (paint != null) findTexture(this) else null
    if (!force && preview === next) return
    if (preview !== next) preview?.setLayerType(View.LAYER_TYPE_HARDWARE, null)
    preview = next
    next?.setLayerType(View.LAYER_TYPE_HARDWARE, paint)
  }

  private fun findTexture(view: View): TextureView? {
    if (view is TextureView) return view
    if (view is ViewGroup) {
      for (index in 0 until view.childCount) {
        val texture = findTexture(view.getChildAt(index))
        if (texture != null) return texture
      }
    }
    return null
  }
}
