package com.ezwebsol.pdfreader

import android.graphics.Bitmap
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.pdf.PdfRenderer
import android.os.Handler
import android.os.Looper
import android.util.LruCache
import android.view.LayoutInflater
import android.view.View
import android.view.ViewGroup
import androidx.recyclerview.widget.RecyclerView
import com.ezwebsol.pdfreader.databinding.ItemPdfPageBinding
import java.util.Collections
import java.util.concurrent.ExecutorService
import java.util.concurrent.Executors
import java.util.concurrent.Future
import kotlin.math.min
import kotlin.math.roundToInt

enum class PdfFitMode {
    FIT_WIDTH,
    FIT_PAGE
}

/**
 * Lazily renders PDF pages via Android's built-in PdfRenderer into a bounded
 * LruCache and recycles unused bitmaps to keep memory consumption minimal.
 */
class PdfPageAdapter(
    private val pdfRenderer: PdfRenderer,
    private val viewportWidthPx: Int,
    private val viewportHeightPx: Int,
    private val density: Float
) : RecyclerView.Adapter<PdfPageAdapter.PageViewHolder>() {

    var fitMode: PdfFitMode = PdfFitMode.FIT_WIDTH
        set(value) {
            if (field != value) {
                field = value
                notifyDataSetChanged()
            }
        }

    private val mainHandler = Handler(Looper.getMainLooper())
    private val renderExecutor: ExecutorService = Executors.newSingleThreadExecutor()
    private val rendererLock = Any()
    private val boundBitmaps: MutableSet<Bitmap> = Collections.synchronizedSet(mutableSetOf())
    private val pageSizeCache = java.util.concurrent.ConcurrentHashMap<Int, Pair<Int, Int>>()

    @Volatile
    private var isReleased = false

    // Use up to 1/8th of available VM memory for page bitmaps
    private val bitmapCache: LruCache<Int, Bitmap> = object : LruCache<Int, Bitmap>(
        ((Runtime.getRuntime().maxMemory() / 1024L).toInt() / 8).coerceAtLeast(4096)
    ) {
        override fun sizeOf(key: Int, bitmap: Bitmap): Int {
            return bitmap.byteCount / 1024
        }

        override fun entryRemoved(
            evicted: Boolean,
            key: Int,
            oldValue: Bitmap,
            newValue: Bitmap?
        ) {
            if (!boundBitmaps.contains(oldValue) && !oldValue.isRecycled) {
                oldValue.recycle()
            }
        }
    }

    override fun getItemCount(): Int = if (isReleased) 0 else pdfRenderer.pageCount

    override fun onCreateViewHolder(parent: ViewGroup, viewType: Int): PageViewHolder {
        val binding = ItemPdfPageBinding.inflate(
            LayoutInflater.from(parent.context),
            parent,
            false
        )
        return PageViewHolder(binding)
    }

    override fun onBindViewHolder(holder: PageViewHolder, position: Int) {
        holder.cancelPendingRender()
        releaseBoundBitmap(holder)

        if (isReleased) return

        holder.boundPageIndex = position

        // Compute display dimensions matching the page's natural aspect ratio
        val pageSize = readPageDimensions(position)
        val displaySize = computeDisplaySize(pageSize.first, pageSize.second)

        val params = holder.binding.imgPdfPage.layoutParams
        params.width = displaySize.first
        params.height = displaySize.second
        holder.binding.imgPdfPage.layoutParams = params

        val cached = bitmapCache.get(position)
        if (cached != null && !cached.isRecycled) {
            boundBitmaps.add(cached)
            holder.currentBitmap = cached
            holder.binding.imgPdfPage.setImageBitmap(cached)
            holder.binding.progressPage.visibility = View.GONE
            return
        }

        holder.binding.imgPdfPage.setImageDrawable(null)
        holder.binding.progressPage.visibility = View.VISIBLE

        holder.pendingFuture = renderExecutor.submit {
            if (isReleased) return@submit
            val rendered = renderPageBitmap(position, displaySize.first, displaySize.second)
            if (rendered != null) {
                if (isReleased) {
                    if (!rendered.isRecycled) rendered.recycle()
                    return@submit
                }
                bitmapCache.put(position, rendered)
                mainHandler.post {
                    if (!isReleased && holder.boundPageIndex == position && !rendered.isRecycled) {
                        boundBitmaps.add(rendered)
                        holder.currentBitmap = rendered
                        holder.binding.imgPdfPage.setImageBitmap(rendered)
                        holder.binding.progressPage.visibility = View.GONE
                    }
                }
            }
        }
    }

    override fun onViewRecycled(holder: PageViewHolder) {
        super.onViewRecycled(holder)
        holder.cancelPendingRender()
        holder.boundPageIndex = RecyclerView.NO_POSITION
        releaseBoundBitmap(holder)
    }

    private fun releaseBoundBitmap(holder: PageViewHolder) {
        holder.binding.imgPdfPage.setImageDrawable(null)
        val bmp = holder.currentBitmap
        holder.currentBitmap = null
        if (bmp != null) {
            boundBitmaps.remove(bmp)
            // Recycle immediately if no longer present in LruCache
            var stillCached = false
            for (entry in bitmapCache.snapshot().values) {
                if (entry === bmp) {
                    stillCached = true
                    break
                }
            }
            if (!stillCached && !bmp.isRecycled) {
                bmp.recycle()
            }
        }
    }

    private fun readPageDimensions(pageIndex: Int): Pair<Int, Int> {
        pageSizeCache[pageIndex]?.let { return it }
        synchronized(rendererLock) {
            if (isReleased) return Pair(viewportWidthPx, (viewportWidthPx * 1.414f).roundToInt())
            val size = try {
                pdfRenderer.openPage(pageIndex).use { page ->
                    Pair(page.width.coerceAtLeast(1), page.height.coerceAtLeast(1))
                }
            } catch (_: Exception) {
                Pair(viewportWidthPx, (viewportWidthPx * 1.414f).roundToInt())
            }
            pageSizeCache[pageIndex] = size
            return size
        }
    }

    private fun computeDisplaySize(pageW: Int, pageH: Int): Pair<Int, Int> {
        val availW = viewportWidthPx.coerceAtLeast(200)
        val availH = viewportHeightPx.coerceAtLeast(200)
        val aspect = pageH.toFloat() / pageW.toFloat()

        return when (fitMode) {
            PdfFitMode.FIT_WIDTH -> {
                Pair(availW, (availW * aspect).roundToInt().coerceAtLeast(1))
            }
            PdfFitMode.FIT_PAGE -> {
                val scale = min(availW.toFloat() / pageW.toFloat(), availH.toFloat() / pageH.toFloat())
                Pair(
                    (pageW * scale).roundToInt().coerceAtLeast(1),
                    (pageH * scale).roundToInt().coerceAtLeast(1)
                )
            }
        }
    }

    private fun renderPageBitmap(pageIndex: Int, displayW: Int, displayH: Int): Bitmap? {
        synchronized(rendererLock) {
            if (isReleased) return null
            return try {
                pdfRenderer.openPage(pageIndex).use { page ->
                    // Render up to 1.5x for crisp zoomed text while capping max dimension at 2048px
                    val targetScale = density.coerceIn(1.0f, 1.5f)
                    var bmpW = (displayW * targetScale).roundToInt()
                    var bmpH = (displayH * targetScale).roundToInt()
                    val maxDim = 2048
                    if (bmpW > maxDim || bmpH > maxDim) {
                        val clampRatio = min(maxDim.toFloat() / bmpW, maxDim.toFloat() / bmpH)
                        bmpW = (bmpW * clampRatio).roundToInt().coerceAtLeast(1)
                        bmpH = (bmpH * clampRatio).roundToInt().coerceAtLeast(1)
                    }

                    val bitmap = Bitmap.createBitmap(bmpW, bmpH, Bitmap.Config.ARGB_8888)
                    Canvas(bitmap).drawColor(Color.WHITE)
                    page.render(bitmap, null, null, PdfRenderer.Page.RENDER_MODE_FOR_DISPLAY)
                    bitmap
                }
            } catch (_: Throwable) {
                null
            }
        }
    }

    fun release() {
        isReleased = true
        renderExecutor.shutdownNow()
        mainHandler.removeCallbacksAndMessages(null)
        boundBitmaps.clear()
        val snapshot = bitmapCache.snapshot()
        bitmapCache.evictAll()
        for (bmp in snapshot.values) {
            if (!bmp.isRecycled) {
                bmp.recycle()
            }
        }
    }

    class PageViewHolder(val binding: ItemPdfPageBinding) :
        RecyclerView.ViewHolder(binding.root) {

        var boundPageIndex: Int = RecyclerView.NO_POSITION
        var currentBitmap: Bitmap? = null
        var pendingFuture: Future<*>? = null

        fun cancelPendingRender() {
            pendingFuture?.cancel(false)
            pendingFuture = null
        }
    }
}
