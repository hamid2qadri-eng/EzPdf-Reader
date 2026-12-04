package com.ezwebsol.pdfreader

import android.content.Intent
import android.os.Bundle
import androidx.appcompat.app.AppCompatActivity
import com.ezwebsol.pdfreader.databinding.ActivityAboutBinding

class AboutActivity : AppCompatActivity() {

    private lateinit var binding: ActivityAboutBinding

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        binding = ActivityAboutBinding.inflate(layoutInflater)
        setContentView(binding.root)

        setSupportActionBar(binding.toolbar)
        supportActionBar?.setDisplayHomeAsUpEnabled(true)
        supportActionBar?.title = getString(R.string.about_title)
        binding.toolbar.setNavigationOnClickListener { finish() }

        binding.txtVersion.text = getString(R.string.version_format, BuildConfig.VERSION_NAME)

        binding.btnPrivacyPolicy.setOnClickListener {
            startActivity(
                Intent(this, LegalActivity::class.java)
                    .putExtra(LegalActivity.EXTRA_MODE, LegalActivity.MODE_PRIVACY)
            )
        }

        binding.btnLicense.setOnClickListener {
            startActivity(
                Intent(this, LegalActivity::class.java)
                    .putExtra(LegalActivity.EXTRA_MODE, LegalActivity.MODE_LICENSE)
            )
        }
    }
}
