package com.ezwebsol.pdfreader

import android.content.Context
import android.net.Uri
import android.provider.OpenableColumns
import org.json.JSONArray
import org.json.JSONObject

data class RecentFile(
    val name: String,
    val uriString: String
)

/**
 * Stores only the display name and URI string of recently opened PDFs
 * in app-private SharedPreferences. No personal or device data is stored.
 */
object RecentFilesStore {

    private const val PREFS_NAME = "ezpdf_recent_files"
    private const val KEY_ITEMS = "recent_items"
    private const val MAX_ITEMS = 10

    fun getRecentFiles(context: Context): List<RecentFile> {
        val prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
        val raw = prefs.getString(KEY_ITEMS, null) ?: return emptyList()
        val result = mutableListOf<RecentFile>()
        try {
            val array = JSONArray(raw)
            for (i in 0 until array.length()) {
                val obj = array.optJSONObject(i) ?: continue
                val name = obj.optString("name", "").trim()
                val uri = obj.optString("uri", "").trim()
                if (name.isNotEmpty() && uri.isNotEmpty()) {
                    result.add(RecentFile(name, uri))
                }
            }
        } catch (_: Exception) {
            return emptyList()
        }
        return result
    }

    fun addRecentFile(context: Context, name: String, uriString: String) {
        val current = getRecentFiles(context).toMutableList()
        current.removeAll { it.uriString == uriString }
        current.add(0, RecentFile(name, uriString))
        val trimmed = current.take(MAX_ITEMS)
        saveList(context, trimmed)
    }

    fun removeRecentFile(context: Context, uriString: String) {
        val current = getRecentFiles(context).filterNot { it.uriString == uriString }
        saveList(context, current)
    }

    fun clearAll(context: Context) {
        context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
            .edit()
            .remove(KEY_ITEMS)
            .apply()
    }

    private fun saveList(context: Context, items: List<RecentFile>) {
        val array = JSONArray()
        for (item in items) {
            val obj = JSONObject()
            obj.put("name", item.name)
            obj.put("uri", item.uriString)
            array.put(obj)
        }
        context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
            .edit()
            .putString(KEY_ITEMS, array.toString())
            .apply()
    }

    fun resolveDisplayName(context: Context, uri: Uri): String {
        var resolvedName: String? = null
        try {
            context.contentResolver.query(
                uri,
                arrayOf(OpenableColumns.DISPLAY_NAME),
                null,
                null,
                null
            )?.use { cursor ->
                if (cursor.moveToFirst()) {
                    val idx = cursor.getColumnIndex(OpenableColumns.DISPLAY_NAME)
                    if (idx >= 0) {
                        resolvedName = cursor.getString(idx)
                    }
                }
            }
        } catch (_: Exception) {
            // Fallback to URI segment if provider blocks display name query
        }

        val fallback = uri.lastPathSegment?.substringAfterLast('/')?.takeIf { it.isNotBlank() }
        return resolvedName?.takeIf { it.isNotBlank() } ?: fallback ?: "Document.pdf"
    }
}
