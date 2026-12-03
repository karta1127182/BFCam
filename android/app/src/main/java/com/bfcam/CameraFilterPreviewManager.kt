package com.bfcam

import android.graphics.ColorMatrixColorFilter
import android.graphics.Paint
import android.view.View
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
  fun updateFilter(paint: Paint?) {
    // Compose the camera subtree so CameraX can replace its preview view freely.
    setLayerType(if (paint == null) View.LAYER_TYPE_NONE else View.LAYER_TYPE_HARDWARE, paint)
    if (paint != null) setLayerPaint(paint)
  }
}
