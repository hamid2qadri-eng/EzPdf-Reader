package com.ezwebsol.pdfreader

import android.content.Intent
import android.graphics.pdf.PdfRenderer
import android.net.Uri
import android.os.Bundle
import android.os.ParcelFileDescriptor
import android.view.Menu
import android.view.MenuItem
import android.view.View
import android.widget.Toast
import androidx.activity.OnBackPressedCallback
import androidx.appcompat.app.AppCompatActivity
import androidx.core.content.FileProvider
import androidx.recyclerview.widget.LinearLayoutManager
import androidx.recyclerview.widget.RecyclerView
import com.ezwebsol.pdfreader.databinding.ActivityPdfViewerBinding
import java.io.File
import java.io.FileOutputStream
import java.io.IOException

class PdfViewerActivity : AppCompatActivity() {

    companion object {
        const val EXTRA_FILE_NAME = "extra_file_name"
        private const val STATE_PAGE = "state_page"
        private const val STATE_ZOOM = "state_zoom"
        private const val STATE_PAN_X = "state_pan_x"
        private const val STATE_PAN_Y = "state_pan_y"
        private const val STATE_FIT_MODE = "state_fit_mode"
    }

    private lateinit var binding: ActivityPdfViewerBinding
    private var fileDescriptor: ParcelFileDescriptor? = null
    private var pdfRenderer: PdfRenderer? = null
    private var pageAdapter: PdfPageAdapter? = null
    private var layoutManager: LinearLayoutManager? = null

    private var documentUri: Uri? = null
    private var documentTitle: String = "Document.pdf"
    private var currentPageIndex: Int = 0
    private var totalPages: Int = 0
    private var savedZoomScale: Float = ZoomablePdfContainer.MIN_SCALE
    private var savedPanX: Float = 0f
    private var savedPanY: Float = 0f
    private var currentFitMode: PdfFitMode = PdfFitMode.FIT_WIDTH

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        binding = ActivityPdfViewerBinding.inflate(layoutInflater)
        setContentView(binding.root)

        setSupportActionBar(binding.toolbar)
        supportActionBar?.setDisplayHomeAsUpEnabled(true)
        binding.toolbar.setNavigationIcon(R.drawable.ic_close)
        binding.toolbar.setNavigationContentDescription(R.string.action_close)
        binding.toolbar.setNavigationOnClickListener { closeDocumentAndExit() }

        onBackPressedDispatcher.addCallback(this, object : OnBackPressedCallback(true) {
            override fun handleOnBackPressed() {
                closeDocumentAndExit()
            }
        })

        documentUri = intent.data
        documentTitle = intent.getStringExtra(EXTRA_FILE_NAME)
            ?: documentUri?.let { RecentFilesStore.resolveDisplayName(this, it) }
            ?: getString(R.string.app_name)
        supportActionBar?.title = documentTitle

        if (savedInstanceState != null) {
            currentPageIndex = savedInstanceState.getInt(STATE_PAGE, 0)
            savedZoomScale = savedInstanceState.getFloat(STATE_ZOOM, ZoomablePdfContainer.MIN_SCALE)
            savedPanX = savedInstanceState.getFloat(STATE_PAN_X, 0f)
            savedPanY = savedInstanceState.getFloat(STATE_PAN_Y, 0f)
            val modeName = savedInstanceState.getString(STATE_FIT_MODE, PdfFitMode.FIT_WIDTH.name)
            currentFitMode = try {
                PdfFitMode.valueOf(modeName)
            } catch (_: IllegalArgumentException) {
                PdfFitMode.FIT_WIDTH
            }
        }

        setupControls()
        binding.zoomContainer.post { openPdfDocument() }
    }

    override fun onSaveInstanceState(outState: Bundle) {
        super.onSaveInstanceState(outState)
        outState.putInt(STATE_PAGE, currentPageIndex)
        outState.putFloat(STATE_ZOOM, binding.zoomContainer.currentScale)
        outState.putFloat(STATE_PAN_X, binding.zoomContainer.panX)
        outState.putFloat(STATE_PAN_Y, binding.zoomContainer.panY)
        outState.putString(STATE_FIT_MODE, currentFitMode.name)
    }

    override fun onCreateOptionsMenu(menu: Menu): Boolean {
        menuInflater.inflate(R.menu.menu_viewer, menu)
        return true
    }

    override fun onOptionsItemSelected(item: MenuItem): Boolean {
        return when (item.itemId) {
            R.id.action_share -> {
                shareCurrentPdf()
                true
            }
            R.id.action_about -> {
                startActivity(Intent(this, AboutActivity::class.java))
                true
            }
            R.id.action_close -> {
                closeDocumentAndExit()
                true
            }
            else -> super.onOptionsItemSelected(item)
        }
    }

    private fun setupControls() {
        binding.btnZoomIn.setOnClickListener {
            binding.zoomContainer.zoomIn()
        }
        binding.btnZoomOut.setOnClickListener {
            binding.zoomContainer.zoomOut()
        }
        binding.btnFitWidth.setOnClickListener {
            currentFitMode = PdfFitMode.FIT_WIDTH
            pageAdapter?.fitMode = PdfFitMode.FIT_WIDTH
            binding.zoomContainer.resetZoom()
            updateFitButtons()
        }
        binding.btnFitPage.setOnClickListener {
            currentFitMode = PdfFitMode.FIT_PAGE
            pageAdapter?.fitMode = PdfFitMode.FIT_PAGE
            binding.zoomContainer.resetZoom()
            updateFitButtons()
        }
        binding.btnErrorClose.setOnClickListener {
            closeDocumentAndExit()
        }
        updateFitButtons()
    }

    private fun updateFitButtons() {
        binding.btnFitWidth.isSelected = currentFitMode == PdfFitMode.FIT_WIDTH
        binding.btnFitPage.isSelected = currentFitMode == PdfFitMode.FIT_PAGE
    }

    private fun openPdfDocument() {
        val uri = documentUri
        if (uri == null) {
            showError(getString(R.string.error_corrupted_pdf))
            return
        }

        try {
            val pfd = contentResolver.openFileDescriptor(uri, "r")
            if (pfd == null) {
                showError(getString(R.string.error_corrupted_pdf))
                return
            }

            val renderer = PdfRenderer(pfd)
            if (renderer.pageCount <= 0) {
                renderer.close()
                pfd.close()
                showError(getString(R.string.error_empty_pdf))
                return
            }

            fileDescriptor = pfd
            pdfRenderer = renderer
            totalPages = renderer.pageCount

            val viewportW = binding.zoomContainer.width.coerceAtLeast(resources.displayMetrics.widthPixels)
            val viewportH = binding.zoomContainer.height.coerceAtLeast(resources.displayMetrics.heightPixels)

            val lm = LinearLayoutManager(this, RecyclerView.VERTICAL, false)
            layoutManager = lm

            val adapter = PdfPageAdapter(
                pdfRenderer = renderer,
                viewportWidthPx = viewportW,
                viewportHeightPx = viewportH,
                density = resources.displayMetrics.density
            ).apply {
                fitMode = currentFitMode
            }
            pageAdapter = adapter

            binding.recyclerPages.apply {
                layoutManager = lm
                this.adapter = adapter
                setHasFixedSize(false)
                addOnScrollListener(object : RecyclerView.OnScrollListener() {
                    override fun onScrolled(recyclerView: RecyclerView, dx: Int, dy: Int) {
                        updateCurrentPageIndicator()
                    }
                })
            }

            val restoredPage = currentPageIndex.coerceIn(0, totalPages - 1)
            lm.scrollToPositionWithOffset(restoredPage, 0)
            currentPageIndex = restoredPage
            updatePageIndicatorText()

            if (savedZoomScale > ZoomablePdfContainer.MIN_SCALE) {
                binding.zoomContainer.restoreState(savedZoomScale, savedPanX, savedPanY)
            }

            binding.errorContainer.visibility = View.GONE
            binding.zoomContainer.visibility = View.VISIBLE
            binding.bottomControls.visibility = View.VISIBLE
        } catch (_: SecurityException) {
            showError(getString(R.string.error_password_protected_pdf))
        } catch (_: IOException) {
            showError(getString(R.string.error_corrupted_pdf))
        } catch (_: IllegalArgumentException) {
            showError(getString(R.string.error_corrupted_pdf))
        } catch (_: OutOfMemoryError) {
            showError(getString(R.string.error_corrupted_pdf))
        }
    }

    private fun updateCurrentPageIndicator() {
        val lm = layoutManager ?: return
        val first = lm.findFirstVisibleItemPosition()
        val last = lm.findLastVisibleItemPosition()
        if (first == RecyclerView.NO_POSITION) return

        val mid = if (last != RecyclerView.NO_POSITION) (first + last) / 2 else first
        if (mid != currentPageIndex && mid in 0 until totalPages) {
            currentPageIndex = mid
            updatePageIndicatorText()
        }
    }

    private fun updatePageIndicatorText() {
        if (totalPages > 0) {
            binding.txtPageIndicator.text = getString(
                R.string.page_indicator_format,
                currentPageIndex + 1,
                totalPages
            )
        }
    }

    private fun showError(message: String) {
        binding.zoomContainer.visibility = View.GONE
        binding.bottomControls.visibility = View.GONE
        binding.errorContainer.visibility = View.VISIBLE
        binding.txtErrorMessage.text = message
    }

    private fun shareCurrentPdf() {
        val uri = documentUri ?: return
        try {
            val sharedDir = File(cacheDir, "shared")
            if (!sharedDir.exists()) {
                sharedDir.mkdirs()
            } else {
                sharedDir.listFiles()?.forEach { it.delete() }
            }

            val safeName = documentTitle.replace(Regex("[^a-zA-Z0-9._-]"), "_").let {
                if (it.endsWith(".pdf", ignoreCase = true)) it else "$it.pdf"
            }
            val tempFile = File(sharedDir, safeName)

            contentResolver.openInputStream(uri)?.use { input ->
                FileOutputStream(tempFile).use { output ->
                    input.copyTo(output)
                }
            } ?: run {
                Toast.makeText(this, R.string.error_share_failed, Toast.LENGTH_SHORT).show()
                return
            }

            val shareUri = FileProvider.getUriForFile(
                this,
                "${packageName}.fileprovider",
                tempFile
            )

            val shareIntent = Intent(Intent.ACTION_SEND).apply {
                type = "application/pdf"
                putExtra(Intent.EXTRA_STREAM, shareUri)
                addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
            }
            startActivity(Intent.createChooser(shareIntent, getString(R.string.share_pdf)))
        } catch (_: Exception) {
            Toast.makeText(this, R.string.error_share_failed, Toast.LENGTH_SHORT).show()
        }
    }

    private fun closeDocumentAndExit() {
        releasePdfResources()
        finish()
    }

    private fun releasePdfResources() {
        binding.recyclerPages.adapter = null
        pageAdapter?.release()
        pageAdapter = null

        try {
            pdfRenderer?.close()
        } catch (_: Exception) {
        }
        pdfRenderer = null

        try {
            fileDescriptor?.close()
        } catch (_: Exception) {
        }
        fileDescriptor = null
    }

    override fun onDestroy() {
        releasePdfResources()
        super.onDestroy()
    }
}
