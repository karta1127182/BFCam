package com.bfcam

import android.app.Activity
import android.content.ContentValues
import android.content.Intent
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.graphics.ImageDecoder
import android.graphics.Matrix
import android.media.ExifInterface
import android.net.Uri
import android.os.Build
import android.os.Environment
import android.provider.MediaStore
import com.facebook.react.bridge.Arguments
import com.facebook.react.bridge.BaseActivityEventListener
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod
import java.io.File
import java.security.MessageDigest
import java.util.concurrent.Executors

class PhotoPickerModule(private val context: ReactApplicationContext) : ReactContextBaseJavaModule(context) {
  private var pending: Promise? = null
  private val executor = Executors.newSingleThreadExecutor()
  private val listener = object : BaseActivityEventListener() {
    override fun onActivityResult(activity: Activity, requestCode: Int, resultCode: Int, data: Intent?) {
      if (requestCode != PHOTO_REQUEST) return
      val promise = pending ?: return
      pending = null
      val uri = data?.data
      if (resultCode != Activity.RESULT_OK || uri == null) {
        promise.resolve(null)
        return
      }
      executor.execute { preparePhoto(uri, promise) }
    }
  }

  init { context.addActivityEventListener(listener) }

  override fun getName() = "BFCamPhotoPicker"

  @ReactMethod
  fun pickPhoto(promise: Promise) {
    val activity = context.currentActivity ?: run {
      promise.reject("PHOTO_PICKER_UNAVAILABLE", "Photo picker unavailable")
      return
    }
    activity.runOnUiThread {
      if (pending != null) {
        promise.reject("PHOTO_PICKER_BUSY", "Photo picker already open")
        return@runOnUiThread
      }
      val intent = if (Build.VERSION.SDK_INT >= 33) Intent(MediaStore.ACTION_PICK_IMAGES)
        else Intent(Intent.ACTION_OPEN_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE)
      intent.type = "image/*"
      pending = promise
      try {
        activity.startActivityForResult(intent, PHOTO_REQUEST)
      } catch (error: Exception) {
        pending = null
        promise.reject("PHOTO_PICKER_UNAVAILABLE", error)
      }
    }
  }

  @ReactMethod
  fun removePhoto(path: String) {
    val file = File(path)
    if (file.parentFile == context.cacheDir && file.name.startsWith(FILE_PREFIX)) file.delete()
  }

  @ReactMethod
  fun removeRecordedVideo(path: String) {
    removeTemporaryFile(path, "VisionCamera_", "mp4")
  }

  @ReactMethod
  fun removeExportedPhoto(path: String) {
    removeTemporaryFile(path, "nitro_image_", "jpg")
  }

  @ReactMethod
  fun saveExportedPhoto(path: String, promise: Promise) {
    publishToAlbum(path, "image/jpeg", MediaStore.Images.Media.EXTERNAL_CONTENT_URI, promise)
  }

  @ReactMethod
  fun saveRecordedVideo(path: String, promise: Promise) {
    publishToAlbum(path, "video/mp4", MediaStore.Video.Media.EXTERNAL_CONTENT_URI, promise)
  }

  private fun publishToAlbum(path: String, mimeType: String, collection: Uri, promise: Promise) {
    if (Build.VERSION.SDK_INT < Build.VERSION_CODES.Q) {
      promise.reject("MEDIA_SAVE_UNSUPPORTED", "MediaStore publishing requires Android 10")
      return
    }
    executor.execute {
      val resolver = context.contentResolver
      var pendingUri: Uri? = null
      try {
        val source = File(path.removePrefix("file://"))
        val values = ContentValues().apply {
          put(MediaStore.MediaColumns.DISPLAY_NAME, source.name)
          put(MediaStore.MediaColumns.MIME_TYPE, mimeType)
          put(MediaStore.MediaColumns.RELATIVE_PATH, "${Environment.DIRECTORY_DCIM}/BFCam")
          put(MediaStore.MediaColumns.IS_PENDING, 1)
        }
        val uri = checkNotNull(resolver.insert(collection, values))
        pendingUri = uri
        checkNotNull(resolver.openOutputStream(uri)).use { output ->
          source.inputStream().use { input -> input.copyTo(output) }
        }
        values.clear()
        values.put(MediaStore.MediaColumns.IS_PENDING, 0)
        check(resolver.update(uri, values, null, null) == 1)
      } catch (error: Exception) {
        pendingUri?.let { uri -> runCatching { resolver.delete(uri, null, null) } }
        promise.reject("MEDIA_SAVE_FAILED", error)
        return@execute
      }
      promise.resolve(null)
    }
  }

  private fun removeTemporaryFile(path: String, prefix: String, extension: String) {
    executor.execute {
      runCatching {
        val file = File(path.removePrefix("file://")).canonicalFile
        val tempDir = File(System.getProperty("java.io.tmpdir") ?: context.cacheDir.path).canonicalFile
        if ((file.parentFile == tempDir || file.parentFile == context.cacheDir.canonicalFile) &&
            file.name.startsWith(prefix) && file.extension == extension) file.delete()
      }
    }
  }

  private val draftFile get() = File(context.noBackupFilesDir, "editor-draft.jpg")

  // Serialize source replacement and cleanup with imports and exports.
  @ReactMethod
  fun pinDraft(path: String, promise: Promise) {
    executor.execute {
      val file = draftFile
      val stage = File(file.parentFile, "editor-draft.tmp")
      try {
        val source = File(path.removePrefix("file://")).canonicalFile
        check(source.isFile && source.length() > 0)
        if (source != file.canonicalFile) {
          check(source.parentFile == context.cacheDir.canonicalFile ||
            source.parentFile == File(System.getProperty("java.io.tmpdir") ?: context.cacheDir.path).canonicalFile)
          source.copyTo(stage, overwrite = true)
          check(stage.renameTo(file))
        }
        promise.resolve(file.absolutePath)
      } catch (error: Exception) {
        stage.delete()
        promise.reject("DRAFT_SOURCE_FAILED", error)
      }
    }
  }

  @ReactMethod
  fun clearDraftSource() {
    executor.execute { draftFile.delete() }
  }

  // Only allow descriptive capture fields. Never copy orientation, thumbnails
  // or pixel dimensions from the unedited file into rendered pixels.
  private fun transferTags(input: ExifInterface, target: File, location: Boolean) {
    val output = ExifInterface(target.path)
    val capture = listOf("Make", "Model", "DateTime", "DateTimeOriginal", "DateTimeDigitized",
      "FNumber", "ExposureTime", "FocalLength", "PhotographicSensitivity", "Flash", "WhiteBalance")
    val gps = listOf("GPSLatitude", "GPSLatitudeRef", "GPSLongitude", "GPSLongitudeRef",
      "GPSAltitude", "GPSAltitudeRef", "GPSDateStamp", "GPSTimeStamp")
    for (key in capture) input.getAttribute(key)?.let { output.setAttribute(key, it) }
    for (key in gps) output.setAttribute(key, if (location) input.getAttribute(key) else null)
    output.saveAttributes()
  }

  @ReactMethod
  fun captureMetadata(source: String, destination: String, promise: Promise) {
    executor.execute {
      val original = File(source.removePrefix("file://"))
      try {
        val target = File(destination.removePrefix("file://")).canonicalFile
        val temp = File(System.getProperty("java.io.tmpdir") ?: context.cacheDir.path).canonicalFile
        check(original.canonicalFile.parentFile == temp && original.name.startsWith("VisionCamera_"))
        try {
          check(target.name.startsWith("nitro_image_") && target.extension == "jpg" &&
            (target.parentFile == temp || target.parentFile == context.cacheDir.canonicalFile))
          transferTags(ExifInterface(original.path), target, false)
        } finally {
          original.delete()
        }
        promise.resolve(null)
      } catch (error: Exception) {
        promise.reject("CAPTURE_METADATA_FAILED", error)
      }
    }
  }

  @ReactMethod
  fun copyMetadata(source: String, destination: String, location: Boolean, promise: Promise) {
    executor.execute {
      try {
        val target = File(destination.removePrefix("file://")).canonicalFile
        check(target.name.startsWith("nitro_image_") && target.extension == "jpg" &&
          (target.parentFile == context.cacheDir.canonicalFile ||
            target.parentFile == File(System.getProperty("java.io.tmpdir") ?: context.cacheDir.path).canonicalFile))
        transferTags(ExifInterface(source.removePrefix("file://")), target, location)
        promise.resolve(true)
      } catch (error: Exception) {
        promise.reject("METADATA_FAILED", error)
      }
    }
  }

  private fun libraryPhotoId(input: java.io.InputStream): String {
    val digest = MessageDigest.getInstance("SHA-256")
    val buffer = ByteArray(64 * 1024)
    while (true) {
      val size = input.read(buffer)
      if (size < 0) break
      digest.update(buffer, 0, size)
    }
    return "library:sha256:" + digest.digest().joinToString("") { byte -> "%02x".format(byte) }
  }

  @ReactMethod
  fun exportPhotoId(path: String, promise: Promise) {
    executor.execute {
      try {
        val file = File(path.removePrefix("file://"))
        promise.resolve(file.inputStream().use { libraryPhotoId(it) })
      } catch (error: Exception) {
        promise.reject("PHOTO_ID_FAILED", error)
      }
    }
  }

  private fun preparePhoto(uri: Uri, promise: Promise) {
    var output: File? = null
    try {
      val photoId = checkNotNull(context.contentResolver.openInputStream(uri)).use { libraryPhotoId(it) }
      val bitmap = decode(uri)
      try {
        output = File.createTempFile(FILE_PREFIX, ".jpg", context.cacheDir)
        check(output.outputStream().use { bitmap.compress(Bitmap.CompressFormat.JPEG, 97, it) })
      } finally {
        bitmap.recycle()
      }
      // An import is normalized to JPEG. Keep available metadata on this
      // private working copy so the user can opt in at export time.
      val normalized = checkNotNull(output)
      runCatching {
        context.contentResolver.openInputStream(uri)?.use { transferTags(ExifInterface(it), normalized, true) }
      }
      promise.resolve(Arguments.createMap().apply {
        putString("path", output.absolutePath)
        putString("photoId", photoId)
      })
    } catch (error: OutOfMemoryError) {
      output?.delete()
      promise.reject("PHOTO_PICKER_OUT_OF_MEMORY", "Not enough memory to import the photo at its original resolution")
    } catch (error: Exception) {
      output?.delete()
      promise.reject("PHOTO_PICKER_DECODE_FAILED", error)
    }
  }

  private fun decode(uri: Uri): Bitmap {
    val resolver = context.contentResolver
    if (Build.VERSION.SDK_INT >= 28) {
      return ImageDecoder.decodeBitmap(ImageDecoder.createSource(resolver, uri)) { decoder, _, _ ->
        decoder.allocator = ImageDecoder.ALLOCATOR_SOFTWARE
      }
    }
    val bitmap = resolver.openInputStream(uri)?.use { BitmapFactory.decodeStream(it) }
      ?: error("Could not decode selected image")
    val orientation = runCatching {
      resolver.openInputStream(uri)?.use { ExifInterface(it).getAttributeInt(ExifInterface.TAG_ORIENTATION, 1) }
    }.getOrNull() ?: 1
    val transform = Matrix()
    when (orientation) {
      2 -> transform.setScale(-1f, 1f)
      3 -> transform.setRotate(180f)
      4 -> transform.setScale(1f, -1f)
      5 -> { transform.setRotate(90f); transform.postScale(-1f, 1f) }
      6 -> transform.setRotate(90f)
      7 -> { transform.setRotate(-90f); transform.postScale(-1f, 1f) }
      8 -> transform.setRotate(-90f)
    }
    if (transform.isIdentity) return bitmap
    val oriented = Bitmap.createBitmap(bitmap, 0, 0, bitmap.width, bitmap.height, transform, true)
    if (oriented !== bitmap) bitmap.recycle()
    return oriented
  }

  override fun invalidate() {
    context.removeActivityEventListener(listener)
    executor.shutdown()
    super.invalidate()
  }

  private companion object {
    const val PHOTO_REQUEST = 2054
    const val FILE_PREFIX = "bfcam-picked-"
  }
}
