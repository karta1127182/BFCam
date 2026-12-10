package com.bfcam

import android.graphics.ColorMatrixColorFilter
import android.graphics.Paint
import android.view.TextureView
import android.view.View
import android.view.ViewGroup
import android.view.ViewTreeObserver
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
  private var filterPaint: Paint? = null
  private var filteredTexture: TextureView? = null
  private val previewWatcher = ViewTreeObserver.OnPreDrawListener {
    if (filteredTexture?.isAttachedToWindow != true) applyPreviewFilter()
    true
  }

  fun updateFilter(paint: Paint?) {
    filterPaint = paint
    if (!isAttachedToWindow) return
    viewTreeObserver.removeOnPreDrawListener(previewWatcher)
    applyPreviewFilter()
    if (paint != null) viewTreeObserver.addOnPreDrawListener(previewWatcher)
  }

  override fun onAttachedToWindow() {
    super.onAttachedToWindow()
    if (filterPaint != null) updateFilter(filterPaint)
  }

  override fun onDetachedFromWindow() {
    viewTreeObserver.removeOnPreDrawListener(previewWatcher)
    filteredTexture?.setLayerPaint(null)
    filteredTexture = null
    super.onDetachedFromWindow()
  }

  private fun applyPreviewFilter() {
    // CameraX compatible mode composites its frames in a TextureView.
    val texture = if (filterPaint == null) null else findTexture(this)
    if (filteredTexture !== texture) filteredTexture?.setLayerPaint(null)
    filteredTexture = texture
    texture?.setLayerPaint(filterPaint)
  }

  private fun findTexture(view: View): TextureView? {
    if (view is TextureView) return view
    if (view is ViewGroup) {
      for (index in 0 until view.childCount) {
        findTexture(view.getChildAt(index))?.let { return it }
      }
    }
    return null
  }
}
