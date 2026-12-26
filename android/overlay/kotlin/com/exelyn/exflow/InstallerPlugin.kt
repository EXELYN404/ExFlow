package com.exelyn.exflow

import android.app.Activity
import android.app.PendingIntent
import android.content.Intent
import android.content.pm.PackageInstaller
import android.net.Uri
import android.os.Build
import android.provider.Settings
import androidx.core.content.FileProvider
import app.tauri.annotation.Command
import app.tauri.annotation.InvokeArg
import app.tauri.annotation.TauriPlugin
import app.tauri.plugin.Invoke
import app.tauri.plugin.Plugin
import app.tauri.plugin.JSObject
import java.io.File

@InvokeArg
class InstallArgs {
  var path: String = ""
}

/**
 * Installs an APK that ExFlow downloaded itself. A PackageInstaller session is
 * used first: the bytes are streamed from our own file handle, so the system
 * never has to read a content URI while the app is in the background (that copy
 * used to fail and surface as "Terjadi masalah saat mengurai paket"). The
 * ACTION_VIEW + FileProvider route stays as a fallback for ROMs that refuse
 * sessions.
 */
@TauriPlugin
class InstallerPlugin(private val activity: Activity) : Plugin(activity) {
  @Command
  fun installApk(invoke: Invoke) {
    val args = invoke.parseArgs(InstallArgs::class.java)
    val file = File(args.path)
    if (!file.exists() || file.length() == 0L) {
      invoke.reject("Berkas pembaruan tidak ditemukan")
      return
    }
    if (!canInstallPackages()) {
      openUnknownSources()
      val result = JSObject()
      result.put("started", false)
      result.put("needsPermission", true)
      invoke.resolve(result)
      return
    }

    var lastError: String? = null
    try {
      startSessionInstall(file)
      val result = JSObject()
      result.put("started", true)
      result.put("needsPermission", false)
      invoke.resolve(result)
      return
    } catch (error: Throwable) {
      lastError = error.message
    }

    try {
      startIntentInstall(file)
      val result = JSObject()
      result.put("started", true)
      result.put("needsPermission", false)
      invoke.resolve(result)
      return
    } catch (error: Throwable) {
      lastError = error.message ?: lastError
    }

    invoke.reject(lastError ?: "Gagal membuka pemasang paket")
  }

  @Command
  fun canInstall(invoke: Invoke) {
    val result = JSObject()
    result.put("allowed", canInstallPackages())
    invoke.resolve(result)
  }

  @Command
  fun openInstallSettings(invoke: Invoke) {
    openUnknownSources()
    invoke.resolve()
  }

  private fun startSessionInstall(file: File) {
    val installer = activity.packageManager.packageInstaller
    // A previous cancelled install can leave a session that blocks the next
    // commit indefinitely. Clear our own stale sessions first.
    runCatching {
      installer.mySessions
        .filter { it.appPackageName == activity.packageName }
        .forEach { runCatching { installer.abandonSession(it.sessionId) } }
    }
    val params = PackageInstaller.SessionParams(PackageInstaller.SessionParams.MODE_FULL_INSTALL)
    params.setAppPackageName(activity.packageName)
    val sessionId = installer.createSession(params)
    try {
      installer.openSession(sessionId).use { session ->
        session.openWrite("ExFlow.apk", 0L, file.length()).use { out ->
          file.inputStream().use { input -> input.copyTo(out) }
          session.fsync(out)
        }
        var flags = PendingIntent.FLAG_UPDATE_CURRENT
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
          flags = flags or PendingIntent.FLAG_MUTABLE
        }
        val callback = Intent(activity, InstallResultReceiver::class.java)
        val pending = PendingIntent.getBroadcast(activity, sessionId, callback, flags)
        session.commit(pending.intentSender)
      }
    } catch (error: Throwable) {
      runCatching { installer.abandonSession(sessionId) }
      throw error
    }
  }

  private fun startIntentInstall(file: File) {
    val uri = FileProvider.getUriForFile(activity, authority(), file)
    val intent = Intent(Intent.ACTION_VIEW)
    intent.setDataAndType(uri, "application/vnd.android.package-archive")
    intent.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
    intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
    activity.startActivity(intent)
  }

  private fun authority(): String = activity.packageName + ".exflow.fileprovider"

  private fun canInstallPackages(): Boolean =
    Build.VERSION.SDK_INT < Build.VERSION_CODES.O || activity.packageManager.canRequestPackageInstalls()

  private fun openUnknownSources() {
    if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return
    val intent = Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES, Uri.parse("package:" + activity.packageName))
    intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
    activity.startActivity(intent)
  }
}
