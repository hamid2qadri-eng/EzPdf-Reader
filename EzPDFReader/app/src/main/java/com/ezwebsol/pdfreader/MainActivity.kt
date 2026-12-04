package com.ezwebsol.pdfreader

import android.content.Intent
import android.net.Uri
import android.os.Bundle
import android.view.LayoutInflater
import android.view.Menu
import android.view.MenuItem
import android.view.View
import android.view.ViewGroup
import android.widget.Toast
import androidx.activity.result.contract.ActivityResultContracts
import androidx.appcompat.app.AppCompatActivity
import androidx.recyclerview.widget.LinearLayoutManager
import androidx.recyclerview.widget.RecyclerView
import com.ezwebsol.pdfreader.databinding.ActivityMainBinding
import com.ezwebsol.pdfreader.databinding.ItemRecentFileBinding

class MainActivity : AppCompatActivity() {

    private lateinit var binding: ActivityMainBinding
    private lateinit var recentAdapter: RecentFilesAdapter

    private val openPdfLauncher = registerForActivityResult(
        ActivityResultContracts.OpenDocument()
    ) { uri: Uri? ->
        if (uri != null) {
            tryTakePersistablePermission(uri)
            val name = RecentFilesStore.resolveDisplayName(this, uri)
            RecentFilesStore.addRecentFile(this, name, uri.toString())
            refreshRecentList()
            launchPdfViewer(uri, name)
        }
    }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        binding = ActivityMainBinding.inflate(layoutInflater)
        setContentView(binding.root)

        setSupportActionBar(binding.toolbar)
        supportActionBar?.title = getString(R.string.app_name)

        recentAdapter = RecentFilesAdapter(
            onClick = { recent -> openRecentFile(recent) }
        )

        binding.recyclerRecent.apply {
            layoutManager = LinearLayoutManager(this@MainActivity)
            adapter = recentAdapter
        }

        binding.btnOpenPdf.setOnClickListener {
            openPdfLauncher.launch(arrayOf("application/pdf"))
        }

        binding.btnClearRecent.setOnClickListener {
            RecentFilesStore.clearAll(this)
            refreshRecentList()
            Toast.makeText(this, R.string.recent_cleared, Toast.LENGTH_SHORT).show()
        }

        handleIncomingIntent(intent)
    }

    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        setIntent(intent)
        handleIncomingIntent(intent)
    }

    override fun onResume() {
        super.onResume()
        refreshRecentList()
    }

    override fun onCreateOptionsMenu(menu: Menu): Boolean {
        menuInflater.inflate(R.menu.menu_home, menu)
        return true
    }

    override fun onOptionsItemSelected(item: MenuItem): Boolean {
        return when (item.itemId) {
            R.id.action_about -> {
                startActivity(Intent(this, AboutActivity::class.java))
                true
            }
            R.id.action_privacy -> {
                startActivity(
                    Intent(this, LegalActivity::class.java)
                        .putExtra(LegalActivity.EXTRA_MODE, LegalActivity.MODE_PRIVACY)
                )
                true
            }
            else -> super.onOptionsItemSelected(item)
        }
    }

    private fun handleIncomingIntent(incomingIntent: Intent?) {
        if (incomingIntent?.action == Intent.ACTION_VIEW) {
            val uri = incomingIntent.data
            if (uri != null) {
                val name = RecentFilesStore.resolveDisplayName(this, uri)
                RecentFilesStore.addRecentFile(this, name, uri.toString())
                launchPdfViewer(uri, name)
                // Prevent re-opening the same external intent on configuration change
                incomingIntent.action = null
            }
        }
    }

    private fun openRecentFile(recent: RecentFile) {
        val uri = Uri.parse(recent.uriString)
        val canRead = try {
            contentResolver.openFileDescriptor(uri, "r")?.use { true } ?: false
        } catch (_: Exception) {
            false
        }

        if (canRead) {
            RecentFilesStore.addRecentFile(this, recent.name, recent.uriString)
            launchPdfViewer(uri, recent.name)
        } else {
            RecentFilesStore.removeRecentFile(this, recent.uriString)
            refreshRecentList()
            Toast.makeText(this, R.string.error_recent_unavailable, Toast.LENGTH_LONG).show()
        }
    }

    private fun tryTakePersistablePermission(uri: Uri) {
        try {
            contentResolver.takePersistableUriPermission(
                uri,
                Intent.FLAG_GRANT_READ_URI_PERMISSION
            )
        } catch (_: SecurityException) {
            // Some document providers issue temporary grants only; ignore safely.
        }
    }

    private fun launchPdfViewer(uri: Uri, displayName: String) {
        val viewerIntent = Intent(this, PdfViewerActivity::class.java).apply {
            data = uri
            putExtra(PdfViewerActivity.EXTRA_FILE_NAME, displayName)
            addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
        }
        startActivity(viewerIntent)
    }

    private fun refreshRecentList() {
        val items = RecentFilesStore.getRecentFiles(this)
        recentAdapter.submitList(items)
        val hasItems = items.isNotEmpty()
        binding.recyclerRecent.visibility = if (hasItems) View.VISIBLE else View.GONE
        binding.txtEmptyRecent.visibility = if (hasItems) View.GONE else View.VISIBLE
        binding.btnClearRecent.visibility = if (hasItems) View.VISIBLE else View.GONE
    }

    private class RecentFilesAdapter(
        private val onClick: (RecentFile) -> Unit
    ) : RecyclerView.Adapter<RecentFilesAdapter.ViewHolder>() {

        private var items: List<RecentFile> = emptyList()

        fun submitList(newItems: List<RecentFile>) {
            items = newItems
            notifyDataSetChanged()
        }

        override fun onCreateViewHolder(parent: ViewGroup, viewType: Int): ViewHolder {
            val binding = ItemRecentFileBinding.inflate(
                LayoutInflater.from(parent.context),
                parent,
                false
            )
            return ViewHolder(binding)
        }

        override fun onBindViewHolder(holder: ViewHolder, position: Int) {
            val item = items[position]
            holder.binding.txtFileName.text = item.name
            holder.binding.root.setOnClickListener { onClick(item) }
        }

        override fun getItemCount(): Int = items.size

        class ViewHolder(val binding: ItemRecentFileBinding) :
            RecyclerView.ViewHolder(binding.root)
    }
}
