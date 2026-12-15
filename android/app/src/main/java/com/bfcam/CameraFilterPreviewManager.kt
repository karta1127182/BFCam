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
    val matrix = values?.takeIf { it.size() == 20 }?.let { colorValues ->
      // Skia uses normalized channel offsets. Android uses offsets in 0..255 units.
      FloatArray(20) { index ->
        val value = colorValues.getDouble(index)
        (if (index % 5 == 4) value * 255 else value).toFloat()
      }
    }
    (view as CameraFilterPreviewView).updateFilter(matrix)
  }
}

private class CameraFilterPreviewView(context: ThemedReactContext) : ReactViewGroup(context) {
  private var filterMatrix: FloatArray? = null
  private var filterPaint: Paint? = null
  private var filteredTexture: TextureView? = null
  private val previewWatcher = ViewTreeObserver.OnPreDrawListener {
    if (filteredTexture?.isAttachedToWindow != true) applyPreviewFilter()
    true
  }

  fun updateFilter(matrix: FloatArray?) {
    if (filterMatrix.contentEquals(matrix)) return
    val wasFiltering = filterPaint != null
    filterMatrix = matrix
    filterPaint = matrix?.let { Paint().apply { colorFilter = ColorMatrixColorFilter(it) } }
    if (!isAttachedToWindow) return
    applyPreviewFilter()
    if (wasFiltering && filterPaint == null) viewTreeObserver.removeOnPreDrawListener(previewWatcher)
    if (!wasFiltering && filterPaint != null) viewTreeObserver.addOnPreDrawListener(previewWatcher)
  }

  override fun onAttachedToWindow() {
    super.onAttachedToWindow()
    if (filterPaint != null) {
      applyPreviewFilter()
      viewTreeObserver.addOnPreDrawListener(previewWatcher)
    }
  }

  override fun onDetachedFromWindow() {
    viewTreeObserver.removeOnPreDrawListener(previewWatcher)
    filteredTexture?.setLayerPaint(null)
    filteredTexture = null
    super.onDetachedFromWindow()
  }

  private fun applyPreviewFilter() {
    // CameraX compatible mode composites its frames in a TextureView.
    val texture = if (filterPaint == null) null
      else filteredTexture?.takeIf { it.isAttachedToWindow } ?: findTexture(this)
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
